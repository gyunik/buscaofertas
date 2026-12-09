import { CATEGORIES, type CategoryId } from "@/lib/constants";
import {
  fetchWithTimeout,
  type IngestOptions,
  type IngestResult,
  type RawIngestedProduct,
} from "./types";
import { mapVtexProduct, type VtexCatalogProduct } from "./vtex";

const ONCITY_FACETS: Record<CategoryId, string> = {
  celulares: "category-1/tecnologia/category-2/celulares/category-3/celulares",
  notebooks: "category-1/tecnologia/category-2/informatica/category-3/notebooks",
  "smart-tvs": "category-1/audio-tv-y-video/category-2/televisores",
  audio: "category-1/audio-tv-y-video/category-2/audio/category-3/auriculares",
  consolas: "category-1/tecnologia/category-2/gaming",
};

/**
 * Ingests products across configured categories from On City VTEX Intelligent Search API.
 */
export async function ingestOnCity(
  options: IngestOptions = {}
): Promise<IngestResult> {
  const targetCategories =
    options.categories ?? CATEGORIES.map((c) => c.id);
  const limit = Math.min(options.limitPerCategory ?? 30, 50);
  const items: RawIngestedProduct[] = [];
  const warnings: string[] = [];

  for (const category of targetCategories) {
    const facet = ONCITY_FACETS[category];
    const url = `https://www.oncity.com/api/io/_v/api/intelligent-search/product_search/trade-policy/1/${facet}?page=1&count=${limit}&sort=orders:desc`;

    try {
      const res = await fetchWithTimeout(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        warnings.push(`On City (${category}): HTTP ${res.status}`);
        continue;
      }

      const json = (await res.json()) as { products?: VtexCatalogProduct[] };
      for (const prod of json.products ?? []) {
        const mapped = mapVtexProduct(
          prod,
          "oncity",
          "https://www.oncity.com",
          category
        );
        if (mapped) items.push(mapped);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`On City (${category}): ${msg}`);
    }
  }

  return { store: "oncity", items, warnings };
}
