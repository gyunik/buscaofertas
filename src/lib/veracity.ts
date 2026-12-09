import type { Client, InStatement } from "@libsql/client";
import type { CategoryId, VeracityStatus } from "./constants";
import { areProductsCompatible, extractSpecs } from "./matcher";

interface ListingRow {
  id: number;
  canonical_id: number;
  store: string;
  brand: string;
  category: CategoryId;
  title: string;
  price: number;
  original_price: number;
  discount_pct: number;
  url: string;
  specs_json: string | null;
}

function parseListingSpecs(row: ListingRow): Record<string, string> {
  if (row.specs_json) {
    try {
      return JSON.parse(row.specs_json) as Record<string, string>;
    } catch {
      // Fallback to title extraction
    }
  }
  return extractSpecs(row.title, row.category).specs;
}

const VERIFIED_THRESHOLD_PCT = 5; // At least 5% cheaper than reference store price
const UPDATE_SQL = `
  UPDATE store_listings
  SET veracity_status = ?,
      veracity_diff_pct = ?,
      reference_store = ?,
      reference_price = ?,
      reference_url = ?,
      reference_title = ?
  WHERE id = ?
`;

/**
 * Recomputes cross-store veracity status for all listings grouped by canonical_id.
 */
export async function recomputeVeracity(db: Client): Promise<{
  verifiedDeals: number;
  sharedPromos: number;
  marketPrices: number;
  singleStore: number;
}> {
  const res = await db.execute(
    `SELECT id, canonical_id, store, brand, category, title, price, original_price, discount_pct, url, specs_json
     FROM store_listings
     WHERE canonical_id IS NOT NULL`
  );
  const rows = res.rows as unknown as ListingRow[];
  const specsById = new Map<number, Record<string, string>>();
  for (const row of rows) {
    specsById.set(Number(row.id), parseListingSpecs(row));
  }

  const byCanonical = new Map<number, ListingRow[]>();
  for (const row of rows) {
    const cid = Number(row.canonical_id);
    const group = byCanonical.get(cid);
    if (group) group.push(row);
    else byCanonical.set(cid, [row]);
  }

  let verifiedDeals = 0;
  let sharedPromos = 0;
  let marketPrices = 0;
  let singleStore = 0;

  const updates: InStatement[] = [];

  for (const group of byCanonical.values()) {
    for (const listing of group) {
      const listingSpecs = specsById.get(Number(listing.id)) ?? {};
      const others = group.filter((o) => {
        if (o.store === listing.store) return false;
        const otherSpecs = specsById.get(Number(o.id)) ?? {};
        return areProductsCompatible(
          listing.category,
          listing.brand,
          listing.title,
          listingSpecs,
          o.title,
          otherSpecs
        ).compatible;
      });

      if (others.length === 0) {
        const status: VeracityStatus =
          listing.discount_pct > 0 ? "single_store" : "no_discount";
        if (status === "single_store") singleStore++;
        updates.push({
          sql: UPDATE_SQL,
          args: [status, null, null, null, null, null, Number(listing.id)],
        });
        continue;
      }

      // Pick the cheapest available listing in other stores so inflated marketplace sellers don't skew veracity
      const ref = others.reduce((cheapest, cur) =>
        cur.price < cheapest.price ? cur : cheapest
      );

      // Compare our listing price against the other store's current price
      const diffPct =
        ref.price > 0
          ? Math.round(((ref.price - listing.price) / ref.price) * 1000) / 10
          : 0;

      // Guard against false cross-store matches (>65% price gap is almost always a different variant/accessory)
      if (diffPct > 65 || diffPct < -65) {
        const fallbackStatus: VeracityStatus =
          listing.discount_pct > 0 ? "single_store" : "no_discount";
        if (fallbackStatus === "single_store") singleStore++;
        updates.push({
          sql: UPDATE_SQL,
          args: [fallbackStatus, null, null, null, null, null, Number(listing.id)],
        });
        continue;
      }

      let status: VeracityStatus;
      const similarListPrice =
        listing.original_price > 0 &&
        Math.abs(ref.original_price - listing.original_price) <=
          listing.original_price * 0.05;

      if (listing.discount_pct <= 0) {
        status = diffPct >= VERIFIED_THRESHOLD_PCT ? "verified_deal" : "no_discount";
      } else if (diffPct >= VERIFIED_THRESHOLD_PCT) {
        status = "verified_deal";
        verifiedDeals++;
      } else if (diffPct >= -1 && ref.discount_pct > 0 && similarListPrice) {
        status = "shared_promo";
        sharedPromos++;
      } else {
        status = "market_price";
        marketPrices++;
      }

      updates.push({
        sql: UPDATE_SQL,
        args: [
          status,
          diffPct,
          ref.store,
          Number(ref.price),
          ref.url,
          ref.title,
          Number(listing.id),
        ],
      });
    }
  }

  const CHUNK_SIZE = 100;
  for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
    await db.batch(updates.slice(i, i + CHUNK_SIZE), "write");
  }

  return { verifiedDeals, sharedPromos, marketPrices, singleStore };
}
