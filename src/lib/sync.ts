import type { InStatement } from "@libsql/client";
import { getDb } from "@/db";
import { ingestFravega } from "@/ingestors/fravega";
import { ingestMercadoLibre } from "@/ingestors/mercadolibre";
import { ingestOnCity } from "@/ingestors/oncity";
import { ingestVtexCatalogStore, VTEX_CATALOG_STORES } from "@/ingestors/vtex";
import type { IngestResult, RawIngestedProduct } from "@/ingestors/types";
import type { CategoryId, StoreId } from "./constants";
import { areProductsCompatible, normalizeProduct } from "./matcher";
import { recomputeVeracity } from "./veracity";

export interface SyncOptions {
  stores?: StoreId[];
  categories?: CategoryId[];
  limitPerCategory?: number;
}

export interface SyncSummary {
  runId: number;
  startedAt: string;
  finishedAt: string;
  countsByStore: Record<string, number>;
  totalUpserted: number;
  veracity: {
    verifiedDeals: number;
    sharedPromos: number;
    marketPrices: number;
    singleStore: number;
  };
  warnings: string[];
}

const UPSERT_CANONICAL_SQL = `
  INSERT INTO canonical_products (canonical_key, ean, brand, category, title, model_code, specs_json, image_url, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(canonical_key) DO UPDATE SET
    ean = COALESCE(canonical_products.ean, excluded.ean),
    model_code = COALESCE(canonical_products.model_code, excluded.model_code),
    specs_json = COALESCE(excluded.specs_json, canonical_products.specs_json),
    image_url = COALESCE(canonical_products.image_url, excluded.image_url),
    updated_at = excluded.updated_at
`;

const UPSERT_LISTING_SQL = `
  INSERT INTO store_listings (
    canonical_id, store, external_id, title, brand, category, ean, model_code,
    price, original_price, discount_pct, installments_text, installments_count,
    url, image_url, in_stock, is_best_seller, best_seller_rank, specs_json, last_seen_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(store, external_id) DO UPDATE SET
    canonical_id = excluded.canonical_id,
    title = excluded.title,
    brand = excluded.brand,
    category = excluded.category,
    ean = COALESCE(excluded.ean, store_listings.ean),
    model_code = COALESCE(excluded.model_code, store_listings.model_code),
    price = excluded.price,
    original_price = excluded.original_price,
    discount_pct = excluded.discount_pct,
    installments_text = excluded.installments_text,
    installments_count = excluded.installments_count,
    url = excluded.url,
    image_url = COALESCE(excluded.image_url, store_listings.image_url),
    in_stock = excluded.in_stock,
    is_best_seller = excluded.is_best_seller,
    best_seller_rank = excluded.best_seller_rank,
    specs_json = excluded.specs_json,
    last_seen_at = excluded.last_seen_at
`;

const INSERT_HISTORY_SQL =
  "INSERT INTO price_history (listing_id, price, original_price, discount_pct, recorded_at) VALUES (?, ?, ?, ?, ?)";

const BATCH_SIZE = 100;

async function runBatchedWrites(
  db: Awaited<ReturnType<typeof getDb>>,
  stmts: InStatement[]
): Promise<void> {
  for (let i = 0; i < stmts.length; i += BATCH_SIZE) {
    await db.batch(stmts.slice(i, i + BATCH_SIZE), "write");
  }
}

interface CanonicalMem {
  id: number | null;
  key: string;
  ean: string | null;
  brand: string;
  category: CategoryId;
  title: string;
  modelCode: string | null;
  specsJson: string;
  specs: Record<string, string>;
  imageUrl: string | null;
}

function parseSpecsSafe(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

/**
 * Runs ingestion across selected stores, normalizes & matches canonical products,
 * records price history, and recomputes cross-store veracity.
 */
export async function runSync(options: SyncOptions = {}): Promise<SyncSummary> {
  const db = await getDb();
  const startedAt = new Date().toISOString();

  const runRes = await db.execute({
    sql: "INSERT INTO sync_runs (started_at, status) VALUES (?, ?)",
    args: [startedAt, "running"],
  });
  const runId = Number(runRes.lastInsertRowid ?? 0);

  const selectedStores = new Set<StoreId>(
    options.stores ?? [
      "fravega",
      "oncity",
      "cetrogar",
      "samsung",
      "motorola",
      "mercadolibre",
    ]
  );
  const ingestOpts = {
    categories: options.categories,
    limitPerCategory: options.limitPerCategory ?? 50,
  };

  const tasks: Promise<IngestResult>[] = [];
  if (selectedStores.has("fravega")) tasks.push(ingestFravega(ingestOpts));
  if (selectedStores.has("oncity")) tasks.push(ingestOnCity(ingestOpts));
  if (selectedStores.has("cetrogar")) {
    tasks.push(ingestVtexCatalogStore(VTEX_CATALOG_STORES.cetrogar, ingestOpts));
  }
  if (selectedStores.has("samsung")) {
    tasks.push(ingestVtexCatalogStore(VTEX_CATALOG_STORES.samsung, ingestOpts));
  }
  if (selectedStores.has("motorola")) {
    tasks.push(ingestVtexCatalogStore(VTEX_CATALOG_STORES.motorola, ingestOpts));
  }
  if (selectedStores.has("mercadolibre")) tasks.push(ingestMercadoLibre(ingestOpts));

  const results = await Promise.all(tasks);
  const warnings: string[] = [];
  const countsByStore: Record<string, number> = {};
  const allItems: RawIngestedProduct[] = [];

  for (const res of results) {
    countsByStore[res.store] = res.items.length;
    warnings.push(...res.warnings);
    allItems.push(...res.items);
  }

  const now = new Date().toISOString();
  // Process EAN-bearing items before fuzzy-only items so canonical products are anchored by EAN first
  allItems.sort((a, b) => (a.ean ? 0 : 1) - (b.ean ? 0 : 1));

  try {
    const [canonRes, lastPriceRes] = await Promise.all([
      db.execute(
        "SELECT id, canonical_key, ean, brand, category, title, model_code, specs_json, image_url FROM canonical_products"
      ),
      db.execute(
        `SELECT sl.store, sl.external_id, ph.price, ph.original_price
         FROM store_listings sl
         LEFT JOIN price_history ph
           ON ph.id = (SELECT MAX(id) FROM price_history WHERE listing_id = sl.id)`
      ),
    ]);

    const byKey = new Map<string, CanonicalMem>();
    const byCatBrand = new Map<string, CanonicalMem[]>();

    for (const row of canonRes.rows) {
      const mem: CanonicalMem = {
        id: Number(row.id),
        key: String(row.canonical_key),
        ean: row.ean ? String(row.ean) : null,
        brand: String(row.brand),
        category: row.category as CategoryId,
        title: String(row.title),
        modelCode: row.model_code ? String(row.model_code) : null,
        specsJson: row.specs_json ? String(row.specs_json) : "{}",
        specs: parseSpecsSafe(row.specs_json ? String(row.specs_json) : null),
        imageUrl: row.image_url ? String(row.image_url) : null,
      };
      byKey.set(mem.key, mem);
      const cb = `${mem.category}|${mem.brand}`;
      const list = byCatBrand.get(cb);
      if (list) list.push(mem);
      else byCatBrand.set(cb, [mem]);
    }

    const prevPriceMap = new Map<string, { price: number; originalPrice: number }>();
    for (const row of lastPriceRes.rows) {
      if (row.price !== null && row.price !== undefined) {
        prevPriceMap.set(`${row.store}|${row.external_id}`, {
          price: Number(row.price),
          originalPrice: Number(row.original_price ?? row.price),
        });
      }
    }

    const canonicalUpserts = new Map<string, CanonicalMem>();
    const resolvedItems: Array<{
      item: RawIngestedProduct;
      norm: ReturnType<typeof normalizeProduct>;
      canonicalKey: string;
    }> = [];

    for (const item of allItems) {
      const norm = normalizeProduct(item);
      const specs = parseSpecsSafe(norm.specsJson);
      const cb = `${item.category}|${norm.brand}`;
      const pool = byCatBrand.get(cb) ?? [];
      let chosen: CanonicalMem | null = null;

      if (norm.ean) {
        const existing = byKey.get(norm.canonicalKey);
        if (existing) {
          const sameIdentity =
            existing.category === item.category &&
            existing.brand === norm.brand &&
            (existing.ean === norm.ean ||
              areProductsCompatible(
                item.category,
                norm.brand,
                item.title,
                specs,
                existing.title,
                existing.specs
              ).compatible);
          if (sameIdentity) {
            // Enrich canonical specs when an EAN-matched official store adds missing RAM/storage
            const mergedSpecs = { ...existing.specs, ...specs };
            if (JSON.stringify(mergedSpecs) !== JSON.stringify(existing.specs)) {
              existing.specs = mergedSpecs;
              existing.specsJson = JSON.stringify(mergedSpecs);
              canonicalUpserts.set(existing.key, existing);
            }
            chosen = existing;
          }
        } else {
          chosen = {
            id: null,
            key: norm.canonicalKey,
            ean: norm.ean,
            brand: norm.brand,
            category: item.category,
            title: item.title,
            modelCode: norm.modelCode,
            specsJson: norm.specsJson,
            specs,
            imageUrl: item.imageUrl ?? null,
          };
          byKey.set(chosen.key, chosen);
          pool.push(chosen);
          byCatBrand.set(cb, pool);
          canonicalUpserts.set(chosen.key, chosen);
        }
      }

      if (!chosen && norm.brand !== "Otras" && norm.brand !== "Genérica") {
        let bestScore = 0;
        for (const cand of pool) {
          const m = areProductsCompatible(
            item.category,
            norm.brand,
            item.title,
            specs,
            cand.title,
            cand.specs
          );
          if (m.compatible && m.score > bestScore) {
            bestScore = m.score;
            chosen = cand;
          }
        }
      }

      if (!chosen) {
        let keyToUse = norm.fallbackKey;
        const conflict = byKey.get(keyToUse);
        if (
          conflict &&
          !areProductsCompatible(
            item.category,
            norm.brand,
            item.title,
            specs,
            conflict.title,
            conflict.specs
          ).compatible
        ) {
          keyToUse = `${norm.fallbackKey}|id:${item.externalId}`;
        }

        chosen = byKey.get(keyToUse) ?? {
          id: null,
          key: keyToUse,
          ean: norm.ean,
          brand: norm.brand,
          category: item.category,
          title: item.title,
          modelCode: norm.modelCode,
          specsJson: norm.specsJson,
          specs,
          imageUrl: item.imageUrl ?? null,
        };
        if (!byKey.has(keyToUse)) {
          byKey.set(keyToUse, chosen);
          pool.push(chosen);
          byCatBrand.set(cb, pool);
          canonicalUpserts.set(chosen.key, chosen);
        }
      }

      resolvedItems.push({ item, norm, canonicalKey: chosen.key });
    }

    if (canonicalUpserts.size > 0) {
      await runBatchedWrites(
        db,
        [...canonicalUpserts.values()].map((c) => ({
          sql: UPSERT_CANONICAL_SQL,
          args: [
            c.key,
            c.ean,
            c.brand,
            c.category,
            c.title,
            c.modelCode,
            c.specsJson,
            c.imageUrl,
            now,
          ],
        }))
      );
    }

    const canonIdsRes = await db.execute(
      "SELECT id, canonical_key FROM canonical_products"
    );
    const keyToId = new Map<string, number>();
    for (const r of canonIdsRes.rows) {
      keyToId.set(String(r.canonical_key), Number(r.id));
    }

    const listingStmts: InStatement[] = [];
    const historyCandidates: RawIngestedProduct[] = [];

    for (const { item, norm, canonicalKey } of resolvedItems) {
      const canonicalId = keyToId.get(canonicalKey);
      if (!canonicalId) continue;

      listingStmts.push({
        sql: UPSERT_LISTING_SQL,
        args: [
          canonicalId,
          item.store,
          item.externalId,
          item.title,
          norm.brand,
          item.category,
          norm.ean,
          norm.modelCode,
          item.price,
          item.originalPrice,
          item.discountPct,
          item.installmentsText ?? null,
          item.installmentsCount ?? null,
          item.url,
          item.imageUrl ?? null,
          item.inStock ? 1 : 0,
          item.isBestSeller ? 1 : 0,
          item.bestSellerRank ?? null,
          norm.specsJson,
          now,
        ],
      });

      const prev = prevPriceMap.get(`${item.store}|${item.externalId}`);
      if (
        !prev ||
        prev.price !== item.price ||
        prev.originalPrice !== item.originalPrice
      ) {
        historyCandidates.push(item);
      }
    }

    await runBatchedWrites(db, listingStmts);

    if (historyCandidates.length > 0) {
      const lIdsRes = await db.execute(
        "SELECT id, store, external_id FROM store_listings"
      );
      const listingIdMap = new Map<string, number>();
      for (const r of lIdsRes.rows) {
        listingIdMap.set(`${r.store}|${r.external_id}`, Number(r.id));
      }

      const historyStmts: InStatement[] = [];
      for (const item of historyCandidates) {
        const listingId = listingIdMap.get(`${item.store}|${item.externalId}`);
        if (!listingId) continue;
        historyStmts.push({
          sql: INSERT_HISTORY_SQL,
          args: [
            listingId,
            item.price,
            item.originalPrice,
            item.discountPct,
            now,
          ],
        });
      }
      await runBatchedWrites(db, historyStmts);
    }
  } catch (err) {
    const finishedAt = new Date().toISOString();
    await db.execute({
      sql: "UPDATE sync_runs SET finished_at = ?, status = ? WHERE id = ?",
      args: [finishedAt, "failed", runId],
    });
    throw err;
  }

  const veracity = await recomputeVeracity(db);
  const finishedAt = new Date().toISOString();
  const summary: SyncSummary = {
    runId,
    startedAt,
    finishedAt,
    countsByStore,
    totalUpserted: allItems.length,
    veracity,
    warnings,
  };

  await db.execute({
    sql: "UPDATE sync_runs SET finished_at = ?, status = ?, summary_json = ? WHERE id = ?",
    args: [
      finishedAt,
      warnings.length > 0 ? "partial" : "completed",
      JSON.stringify(summary),
      runId,
    ],
  });

  return summary;
}
