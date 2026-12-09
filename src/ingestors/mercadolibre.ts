import { CATEGORIES, CATEGORY_MAP, type CategoryId } from "@/lib/constants";
import {
  computeDiscountPct,
  fetchWithTimeout,
  type IngestOptions,
  type IngestResult,
  type RawIngestedProduct,
} from "./types";

interface MeliSearchItem {
  id: string;
  title: string;
  price: number;
  original_price?: number | null;
  permalink: string;
  thumbnail?: string;
  available_quantity?: number;
  installments?: {
    quantity?: number;
    amount?: number;
    rate?: number;
  } | null;
  attributes?: Array<{
    id?: string;
    value_name?: string | null;
  }>;
}

interface MeliHighlightsResponse {
  content?: Array<{
    id?: string;
    position?: number;
    type?: string;
  }>;
}

interface ApifyMeliListing {
  id?: string;
  itemId?: string;
  title?: string;
  permalink?: string;
  price?: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  soldQuantity?: number | null;
  thumbnailUrl?: string;
  images?: string[];
  installments?: {
    quantity?: number;
    amount?: number;
    rate?: number;
  } | null;
}

const APIFY_CATEGORY_QUERIES: Record<CategoryId, string[]> = {
  celulares: ["celular samsung", "celular motorola", "celular xiaomi", "iphone"],
  notebooks: ["notebook lenovo", "notebook hp", "notebook asus"],
  "smart-tvs": ["smart tv samsung", "smart tv lg", "smart tv tcl"],
  audio: ["auriculares jbl", "auriculares sony", "auriculares hyperx"],
  consolas: ["playstation 5", "nintendo switch", "xbox series"],
};

const CATEGORY_NOISE_PATTERNS: Record<CategoryId, { exclude: RegExp; minPrice: number }> = {
  celulares: {
    exclude: /\b(cable|usb|funda|case|vidrio|templado|hidrogel|cargador|power\s*bank|powerbank|soporte|adaptador|auricular|tripode|aro|guia|guía|libro|manual|protector|lamina|lámina)\b/i,
    minPrice: 80000,
  },
  notebooks: {
    exclude: /\b(funda|mochila|bolso|cargador|bateria|base\s*refrigerante|cooler|soporte|teclado\s*repuesto|pantalla\s*repuesto)\b/i,
    minPrice: 200000,
  },
  "smart-tvs": {
    exclude: /\b(control\s*remoto|soporte|tira\s*led|cable|antena|tv\s*box|chromecast|stick)\b/i,
    minPrice: 150000,
  },
  audio: {
    exclude: /\b(almohadilla|funda|estuche|cable|adaptador|soporte)\b/i,
    minPrice: 10000,
  },
  consolas: {
    exclude: /\b(funda|estuche|vidrio|templado|skin|sticker|cable|fuente|cargador)\b/i,
    minPrice: 50000,
  },
};

function isRelevantForCategory(
  category: CategoryId,
  title: string,
  price: number
): boolean {
  const rule = CATEGORY_NOISE_PATTERNS[category];
  if (price < rule.minPrice) return false;
  return !rule.exclude.test(title);
}

async function resolveMeliAccessToken(): Promise<{
  token: string | null;
  warning?: string;
}> {
  const directToken = process.env.MELI_ACCESS_TOKEN?.trim();
  const clientId = process.env.MELI_CLIENT_ID?.trim();
  const clientSecret = process.env.MELI_CLIENT_SECRET?.trim();
  const refreshToken = process.env.MELI_REFRESH_TOKEN?.trim();

  if (clientId && clientSecret && refreshToken) {
    try {
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
      });
      const res = await fetchWithTimeout("https://api.mercadolibre.com/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (res.ok) {
        const data = (await res.json()) as { access_token?: string };
        if (data.access_token) return { token: data.access_token };
      }
      return {
        token: directToken || null,
        warning: `No se pudo renovar el token OAuth de Mercado Libre (HTTP ${res.status}).`,
      };
    } catch (err) {
      return {
        token: directToken || null,
        warning: `Error renovando token MeLi: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  if (directToken) return { token: directToken };
  return { token: null };
}

function getAttr(item: MeliSearchItem, id: string): string | null {
  const found = item.attributes?.find((a) => a.id === id);
  return found?.value_name?.trim() || null;
}

async function fetchBestSellerIds(
  meliCategoryId: string,
  token: string
): Promise<Map<string, number>> {
  const ranks = new Map<string, number>();
  try {
    const res = await fetchWithTimeout(
      `https://api.mercadolibre.com/highlights/MLA/category/${meliCategoryId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return ranks;
    const data = (await res.json()) as MeliHighlightsResponse;
    for (const entry of data.content ?? []) {
      if (entry.id && typeof entry.position === "number") {
        ranks.set(entry.id, entry.position);
      }
    }
  } catch {
    // Highlights endpoint is optional
  }
  return ranks;
}

async function ingestViaApify(
  apifyToken: string,
  options: IngestOptions
): Promise<IngestResult> {
  const targetCategories =
    options.categories ?? CATEGORIES.map((c) => c.id);
  const maxItems = Math.min(options.limitPerCategory ?? 40, 45);
  const items: RawIngestedProduct[] = [];
  const warnings: string[] = [];

  for (const category of targetCategories) {
    const queries = APIFY_CATEGORY_QUERIES[category];
    const url = `https://api.apify.com/v2/acts/piotrv1001~mercado-libre-listings-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(apifyToken)}&timeout=120`;

    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: "MLA",
            searchQueries: queries,
            maxItems,
          }),
        },
        125000
      );

      if (!res.ok && res.status !== 201) {
        warnings.push(`Mercado Libre Apify (${category}): HTTP ${res.status}`);
        continue;
      }

      const listings = (await res.json()) as ApifyMeliListing[];
      if (!Array.isArray(listings)) continue;

      const categoryItems: Array<RawIngestedProduct & { _sold: number }> = [];

      for (const entry of listings) {
        const externalId = String(entry.itemId || entry.id || "").trim();
        const title = entry.title?.trim();
        const rawPrice = entry.price ?? 0;
        const permalink = entry.permalink?.trim();
        if (!externalId || !title || rawPrice <= 0 || !permalink) continue;
        if (!isRelevantForCategory(category, title, rawPrice)) continue;

        const { price, originalPrice, discountPct } = computeDiscountPct(
          rawPrice,
          entry.originalPrice ?? rawPrice,
          entry.discountPercent
        );

        let installmentsText: string | null = null;
        let installmentsCount: number | null = null;
        if (
          entry.installments &&
          (entry.installments.rate ?? 1) === 0 &&
          (entry.installments.quantity ?? 0) > 1 &&
          entry.installments.amount
        ) {
          installmentsCount = entry.installments.quantity ?? null;
          installmentsText = `${installmentsCount} cuotas sin interés de $${Math.round(entry.installments.amount).toLocaleString("es-AR")}`;
        }

        const soldQty = entry.soldQuantity ?? 0;

        categoryItems.push({
          store: "mercadolibre",
          externalId,
          title,
          brand: "Genérica",
          category,
          ean: null,
          modelCode: null,
          price,
          originalPrice,
          discountPct,
          installmentsText,
          installmentsCount,
          url: permalink,
          imageUrl:
            entry.thumbnailUrl || entry.images?.[0] || null,
          inStock: true,
          isBestSeller: false,
          bestSellerRank: null,
          _sold: soldQty,
        });
      }

      // Rank top 10 sold items in this category as Best Sellers
      const ranked = [...categoryItems]
        .filter((x) => x._sold > 0)
        .sort((a, b) => b._sold - a._sold)
        .slice(0, 10);
      ranked.forEach((entry, idx) => {
        entry.isBestSeller = true;
        entry.bestSellerRank = idx + 1;
      });

      for (const { _sold: _ignored, ...clean } of categoryItems) {
        void _ignored;
        items.push(clean);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`Mercado Libre Apify (${category}): ${msg}`);
    }
  }

  return { store: "mercadolibre", items, warnings };
}

/**
 * Ingests Mercado Libre Argentina listings via official OAuth API or Apify fallback.
 */
export async function ingestMercadoLibre(
  options: IngestOptions = {}
): Promise<IngestResult> {
  const targetCategories =
    options.categories ?? CATEGORIES.map((c) => c.id);
  const limit = Math.min(options.limitPerCategory ?? 30, 50);
  const items: RawIngestedProduct[] = [];
  const warnings: string[] = [];

  const { token, warning } = await resolveMeliAccessToken();
  if (warning) warnings.push(warning);

  if (!token) {
    const apifyToken = process.env.APIFY_TOKEN?.trim();
    if (apifyToken) {
      return ingestViaApify(apifyToken, options);
    }
    warnings.push(
      "Mercado Libre requiere credenciales OAuth (OpenPlatform) o APIFY_TOKEN en .env.local. Se omitió MeLi en esta sincronización."
    );
    return { store: "mercadolibre", items, warnings };
  }

  for (const category of targetCategories) {
    const meliCategoryId = CATEGORY_MAP[category].meliId;
    const bestSellerRanks = await fetchBestSellerIds(meliCategoryId, token);

    const url = `https://api.mercadolibre.com/sites/MLA/search?category=${meliCategoryId}&limit=${limit}`;
    try {
      const res = await fetchWithTimeout(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      if (!res.ok) {
        warnings.push(`Mercado Libre (${category}): HTTP ${res.status}`);
        continue;
      }

      const data = (await res.json()) as { results?: MeliSearchItem[] };
      for (const entry of data.results ?? []) {
        if (!entry.id || !entry.title || !entry.price) continue;

        const { price, originalPrice, discountPct } = computeDiscountPct(
          entry.price,
          entry.original_price ?? entry.price
        );

        const brand = getAttr(entry, "BRAND") || "Genérica";
        const modelCode =
          getAttr(entry, "ALPHANUMERIC_MODEL") || getAttr(entry, "MODEL");
        const ean = getAttr(entry, "GTIN");
        const ram = getAttr(entry, "RAM") || getAttr(entry, "RAM_MEMORY");
        const storage = getAttr(entry, "INTERNAL_MEMORY") || getAttr(entry, "STORAGE_CAPACITY");
        const screen = getAttr(entry, "DISPLAY_SIZE");
        const cpu = getAttr(entry, "PROCESSOR_MODEL") || getAttr(entry, "PROCESSOR_LINE");
        const rank = bestSellerRanks.get(entry.id) ?? null;

        let installmentsText: string | null = null;
        let installmentsCount: number | null = null;
        if (
          entry.installments &&
          (entry.installments.rate ?? 1) === 0 &&
          (entry.installments.quantity ?? 0) > 1 &&
          entry.installments.amount
        ) {
          installmentsCount = entry.installments.quantity ?? null;
          installmentsText = `${installmentsCount} cuotas sin interés de $${Math.round(entry.installments.amount).toLocaleString("es-AR")}`;
        }

        items.push({
          store: "mercadolibre",
          externalId: entry.id,
          title: entry.title.trim(),
          brand,
          category,
          ean,
          modelCode,
          specs: ram || storage || screen || cpu ? { ram, storage, screen, cpu } : null,
          price,
          originalPrice,
          discountPct,
          installmentsText,
          installmentsCount,
          url: entry.permalink,
          imageUrl: entry.thumbnail?.replace(/^http:/, "https:") || null,
          inStock: (entry.available_quantity ?? 1) > 0,
          isBestSeller: rank !== null,
          bestSellerRank: rank,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`Mercado Libre (${category}): ${msg}`);
    }
  }

  return { store: "mercadolibre", items, warnings };
}
