import { getDb } from "@/db";
import { ingestFravega } from "@/ingestors/fravega";
import { ingestMercadoLibre } from "@/ingestors/mercadolibre";
import { ingestOnCity } from "@/ingestors/oncity";
import { ingestVtexCatalogStore, VTEX_CATALOG_STORES } from "@/ingestors/vtex";
import type { IngestResult, RawIngestedProduct } from "@/ingestors/types";
import type { CategoryId, StoreId } from "./constants";
import { findExistingCanonicalId, normalizeProduct } from "./matcher";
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
    image_url = COALESCE(canonical_products.image_url, excluded.image_url),
    updated_at = excluded.updated_at
`;

const GET_CANONICAL_ID_SQL =
  "SELECT id FROM canonical_products WHERE canonical_key = ?";

const UPSERT_LISTING_SQL = `
  INSERT INTO store_listings (
    canonical_id, store, external_id, title, brand, category, ean, model_code,
    price, original_price, discount_pct, installments_text, installments_count,
    url, image_url, in_stock, is_best_seller, best_seller_rank, last_seen_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    last_seen_at = excluded.last_seen_at
`;

const GET_LISTING_ID_SQL =
  "SELECT id FROM store_listings WHERE store = ? AND external_id = ?";

const GET_LAST_HISTORY_SQL =
  "SELECT price, original_price FROM price_history WHERE listing_id = ? ORDER BY id DESC LIMIT 1";

const INSERT_HISTORY_SQL =
  "INSERT INTO price_history (listing_id, price, original_price, discount_pct, recorded_at) VALUES (?, ?, ?, ?, ?)";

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
  const tx = await db.transaction("write");

  try {
    for (const item of allItems) {
      const norm = normalizeProduct(item);
      let canonicalId: number | null = null;

      if (!norm.ean) {
        canonicalId = await findExistingCanonicalId(
          tx,
          item.category,
          norm.brand,
          item.title,
          norm.specsJson
        );
      }

      if (canonicalId === null) {
        await tx.execute({
          sql: UPSERT_CANONICAL_SQL,
          args: [
            norm.canonicalKey,
            norm.ean,
            norm.brand,
            item.category,
            item.title,
            norm.modelCode,
            norm.specsJson,
            item.imageUrl ?? null,
            now,
          ],
        });

        const cRes = await tx.execute({
          sql: GET_CANONICAL_ID_SQL,
          args: [norm.canonicalKey],
        });
        const cRow = cRes.rows[0] as unknown as { id: number } | undefined;
        if (!cRow) continue;
        canonicalId = Number(cRow.id);
      }

      await tx.execute({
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
          now,
        ],
      });

      const lRes = await tx.execute({
        sql: GET_LISTING_ID_SQL,
        args: [item.store, item.externalId],
      });
      const lRow = lRes.rows[0] as unknown as { id: number } | undefined;
      if (!lRow) continue;
      const listingId = Number(lRow.id);

      const prevRes = await tx.execute({
        sql: GET_LAST_HISTORY_SQL,
        args: [listingId],
      });
      const prev = prevRes.rows[0] as unknown as
        | { price: number; original_price: number }
        | undefined;

      if (!prev || Number(prev.price) !== item.price || Number(prev.original_price) !== item.originalPrice) {
        await tx.execute({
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
    }

    await tx.commit();
  } catch (err) {
    await tx.rollback();
    const finishedAt = new Date().toISOString();
    await db.execute({
      sql: "UPDATE sync_runs SET finished_at = ?, status = ? WHERE id = ?",
      args: [finishedAt, "failed", runId],
    });
    throw err;
  } finally {
    tx.close();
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
