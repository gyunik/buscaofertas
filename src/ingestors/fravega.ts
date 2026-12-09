import { CATEGORIES, type CategoryId } from "@/lib/constants";
import {
  computeDiscountPct,
  fetchWithTimeout,
  type IngestOptions,
  type IngestResult,
  type RawIngestedProduct,
} from "./types";

const FRAVEGA_PATHS: Record<CategoryId, string> = {
  celulares: "/l/celulares/celulares-liberados/",
  notebooks: "/l/informatica/notebooks/",
  "smart-tvs": "/l/tv-y-video/tv/",
  audio: "/l/audio/auriculares/",
  consolas: "/l/videojuegos/consolas/",
};

interface FravegaSkuItem {
  code?: string;
  sponsored?: boolean;
  item?: {
    title?: string;
    slug?: string;
    gtin?: { number?: string };
    brand?: { name?: string };
    images?: string[];
  };
  images?: string[];
  pricing?: {
    salePrice?: number;
    listPrice?: number;
    discount?: number;
  };
  stock?: {
    labels?: string[];
  };
}

function buildFravegaImage(hash?: string): string | null {
  if (!hash) return null;
  if (hash.startsWith("http")) return hash;
  return `https://images.fravega.com/f500/${hash}`;
}

function parseFravegaHtml(html: string): FravegaSkuItem[] {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) return [];

  const data = JSON.parse(match[1]);
  const rootQuery = data?.props?.pageProps?.__APOLLO_STATE__?.ROOT_QUERY;
  if (!rootQuery || typeof rootQuery !== "object") return [];

  const itemsKey = Object.keys(rootQuery).find((k) => k.startsWith("items("));
  if (!itemsKey) return [];

  const results = rootQuery[itemsKey]?.results;
  return Array.isArray(results) ? results : [];
}

/**
 * Ingests products across configured categories from Frávega SSR Next.js payloads.
 */
export async function ingestFravega(
  options: IngestOptions = {}
): Promise<IngestResult> {
  const targetCategories =
    options.categories ?? CATEGORIES.map((c) => c.id);
  const limit = options.limitPerCategory ?? 50;
  const items: RawIngestedProduct[] = [];
  const warnings: string[] = [];

  for (const category of targetCategories) {
    const catPath = FRAVEGA_PATHS[category];
    const seen = new Set<string>();
    let page = 1;
    let collected = 0;

    while (collected < limit && page <= 4) {
      const url = `https://www.fravega.com${catPath}${page > 1 ? `?page=${page}` : ""}`;
      try {
        const res = await fetchWithTimeout(url);
        if (!res.ok) {
          warnings.push(`Frávega (${category} p${page}): HTTP ${res.status}`);
          break;
        }
        const html = await res.text();
        const rawResults = parseFravegaHtml(html);
        if (rawResults.length === 0) break;

        let addedInPage = 0;
        for (const entry of rawResults) {
          const code = String(entry.code ?? "").trim();
          const title = entry.item?.title?.trim();
          const salePrice = entry.pricing?.salePrice ?? 0;
          if (!code || !title || salePrice <= 0 || seen.has(code)) continue;

          seen.add(code);
          const listPrice = entry.pricing?.listPrice ?? salePrice;
          const { price, originalPrice, discountPct } = computeDiscountPct(
            salePrice,
            listPrice,
            entry.pricing?.discount
          );

          const slug = entry.item?.slug;
          const productUrl = slug
            ? `https://www.fravega.com/p/${slug}-${code}/`
            : `https://www.fravega.com${catPath}`;

          const imageHash = entry.images?.[0] ?? entry.item?.images?.[0];
          const inStock = (entry.stock?.labels?.length ?? 0) > 0;

          items.push({
            store: "fravega",
            externalId: code,
            title,
            brand: entry.item?.brand?.name?.trim() || "Genérica",
            category,
            ean: entry.item?.gtin?.number?.trim() || null,
            modelCode: null,
            price,
            originalPrice,
            discountPct,
            installmentsText: null,
            installmentsCount: null,
            url: productUrl,
            imageUrl: buildFravegaImage(imageHash),
            inStock,
          });
          addedInPage++;
          collected++;
          if (collected >= limit) break;
        }

        if (addedInPage === 0) break;
        page++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        warnings.push(`Frávega (${category} p${page}): ${msg}`);
        break;
      }
    }
  }

  return { store: "fravega", items, warnings };
}
