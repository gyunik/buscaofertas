import { getDb } from "@/db";
import type { InValue } from "@libsql/client";
import type { CategoryId, StoreId, VeracityStatus } from "./constants";

export interface ProductListingDTO {
  id: number;
  canonicalId: number | null;
  store: StoreId;
  externalId: string;
  title: string;
  brand: string;
  category: CategoryId;
  ean: string | null;
  modelCode: string | null;
  price: number;
  originalPrice: number;
  discountPct: number;
  installmentsText: string | null;
  installmentsCount: number | null;
  url: string;
  imageUrl: string | null;
  inStock: boolean;
  isBestSeller: boolean;
  bestSellerRank: number | null;
  veracityStatus: VeracityStatus;
  veracityDiffPct: number | null;
  referenceStore: StoreId | null;
  referencePrice: number | null;
  referenceUrl: string | null;
  referenceTitle: string | null;
  lastSeenAt: string;
}

export interface ProductQueryParams {
  category?: string;
  brand?: string;
  store?: string;
  minPrice?: number;
  maxPrice?: number;
  minDiscount?: number;
  q?: string;
  onlyVerified?: boolean;
  onlyBestSellers?: boolean;
  sort?: string;
  limit?: number;
}

export interface ProductsResponse {
  items: ProductListingDTO[];
  brands: string[];
  stats: {
    totalListings: number;
    verifiedDeals: number;
    matchedAcrossStores: number;
    countsByStore: Record<string, number>;
    lastSyncAt: string | null;
    lastSyncWarnings: string[];
  };
}

const SORT_CLAUSE: Record<string, string> = {
  discount_desc: "discount_pct DESC, veracity_diff_pct DESC, price ASC",
  veracity_desc:
    "CASE WHEN veracity_status = 'verified_deal' THEN 0 WHEN veracity_status = 'shared_promo' THEN 1 ELSE 2 END ASC, veracity_diff_pct DESC, discount_pct DESC",
  price_asc: "price ASC, discount_pct DESC",
  price_desc: "price DESC, discount_pct DESC",
  bestseller:
    "is_best_seller DESC, COALESCE(best_seller_rank, 9999) ASC, discount_pct DESC",
};

function mapRow(row: Record<string, unknown>): ProductListingDTO {
  return {
    id: Number(row.id),
    canonicalId: row.canonical_id !== null ? Number(row.canonical_id) : null,
    store: String(row.store) as StoreId,
    externalId: String(row.external_id),
    title: String(row.title),
    brand: String(row.brand),
    category: String(row.category) as CategoryId,
    ean: row.ean ? String(row.ean) : null,
    modelCode: row.model_code ? String(row.model_code) : null,
    price: Number(row.price),
    originalPrice: Number(row.original_price),
    discountPct: Number(row.discount_pct),
    installmentsText: row.installments_text ? String(row.installments_text) : null,
    installmentsCount:
      row.installments_count !== null ? Number(row.installments_count) : null,
    url: String(row.url),
    imageUrl: row.image_url ? String(row.image_url) : null,
    inStock: Number(row.in_stock) === 1,
    isBestSeller: Number(row.is_best_seller) === 1,
    bestSellerRank:
      row.best_seller_rank !== null ? Number(row.best_seller_rank) : null,
    veracityStatus: String(row.veracity_status) as VeracityStatus,
    veracityDiffPct:
      row.veracity_diff_pct !== null ? Number(row.veracity_diff_pct) : null,
    referenceStore: row.reference_store ? (String(row.reference_store) as StoreId) : null,
    referencePrice: row.reference_price !== null ? Number(row.reference_price) : null,
    referenceUrl: row.reference_url ? String(row.reference_url) : null,
    referenceTitle: row.reference_title ? String(row.reference_title) : null,
    lastSeenAt: String(row.last_seen_at),
  };
}

/**
 * Queries filtered store listings, facet brands, and aggregate stats from libSQL/Turso.
 */
export async function queryProducts(
  params: ProductQueryParams = {}
): Promise<ProductsResponse> {
  const db = await getDb();
  const where: string[] = ["in_stock = 1"];
  const args: InValue[] = [];

  if (params.category && params.category !== "all") {
    where.push("category = ?");
    args.push(params.category);
  }
  if (params.brand && params.brand !== "all") {
    where.push("brand = ?");
    args.push(params.brand);
  }
  if (params.store && params.store !== "all") {
    where.push("store = ?");
    args.push(params.store);
  }
  if (typeof params.minPrice === "number" && params.minPrice > 0) {
    where.push("price >= ?");
    args.push(params.minPrice);
  }
  if (typeof params.maxPrice === "number" && params.maxPrice > 0) {
    where.push("price <= ?");
    args.push(params.maxPrice);
  }
  if (typeof params.minDiscount === "number" && params.minDiscount > 0) {
    where.push("discount_pct >= ?");
    args.push(params.minDiscount);
  }
  if (params.onlyVerified) {
    where.push("veracity_status = 'verified_deal'");
  }
  if (params.onlyBestSellers) {
    where.push("is_best_seller = 1");
  }
  if (params.q && params.q.trim()) {
    const pattern = `%${params.q.trim()}%`;
    where.push("(title LIKE ? OR brand LIKE ? OR ean LIKE ? OR model_code LIKE ?)");
    args.push(pattern, pattern, pattern, pattern);
  }

  const orderBy = SORT_CLAUSE[params.sort ?? "discount_desc"] ?? SORT_CLAUSE.discount_desc;
  const limit = Math.min(Math.max(params.limit ?? 60, 1), 200);

  const sql = `
    SELECT * FROM store_listings
    WHERE ${where.join(" AND ")}
    ORDER BY ${orderBy}
    LIMIT ?
  `;

  const brandWhere =
    params.category && params.category !== "all" ? "WHERE category = ?" : "";
  const brandArgs: InValue[] =
    params.category && params.category !== "all" ? [params.category] : [];

  const [
    listingsRes,
    brandsRes,
    totalRes,
    verifiedRes,
    matchedRes,
    storeCountsRes,
    lastRunRes,
  ] = await Promise.all([
    db.execute({ sql, args: [...args, limit] }),
    db.execute({
      sql: `SELECT DISTINCT brand FROM store_listings ${brandWhere} ORDER BY brand ASC`,
      args: brandArgs,
    }),
    db.execute("SELECT COUNT(*) as total FROM store_listings WHERE in_stock = 1"),
    db.execute(
      "SELECT COUNT(*) as total FROM store_listings WHERE veracity_status = 'verified_deal'"
    ),
    db.execute(
      `SELECT COUNT(*) as total FROM (
         SELECT canonical_id FROM store_listings
         WHERE canonical_id IS NOT NULL
         GROUP BY canonical_id HAVING COUNT(DISTINCT store) > 1
       )`
    ),
    db.execute("SELECT store, COUNT(*) as cnt FROM store_listings GROUP BY store"),
    db.execute(
      "SELECT finished_at, started_at, summary_json FROM sync_runs ORDER BY id DESC LIMIT 1"
    ),
  ]);

  const totalRow = totalRes.rows[0] as unknown as { total?: number } | undefined;
  const verifiedRow = verifiedRes.rows[0] as unknown as { total?: number } | undefined;
  const matchedRow = matchedRes.rows[0] as unknown as { total?: number } | undefined;

  const countsByStore: Record<string, number> = {};
  for (const r of storeCountsRes.rows as unknown as Array<{ store: string; cnt: number }>) {
    countsByStore[r.store] = Number(r.cnt);
  }

  const lastRun = lastRunRes.rows[0] as unknown as
    | { finished_at?: string; started_at?: string; summary_json?: string }
    | undefined;

  let lastSyncWarnings: string[] = [];
  if (lastRun?.summary_json) {
    try {
      const parsed = JSON.parse(lastRun.summary_json) as { warnings?: string[] };
      lastSyncWarnings = parsed.warnings ?? [];
    } catch {
      // ignore malformed summary
    }
  }

  return {
    items: listingsRes.rows.map((r) => mapRow(r as unknown as Record<string, unknown>)),
    brands: brandsRes.rows.map((b) => String(b.brand)),
    stats: {
      totalListings: Number(totalRow?.total ?? 0),
      verifiedDeals: Number(verifiedRow?.total ?? 0),
      matchedAcrossStores: Number(matchedRow?.total ?? 0),
      countsByStore,
      lastSyncAt: lastRun?.finished_at ?? lastRun?.started_at ?? null,
      lastSyncWarnings,
    },
  };
}
