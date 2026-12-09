import type { CategoryId, StoreId } from "@/lib/constants";

export interface RawIngestedProduct {
  store: StoreId;
  externalId: string;
  title: string;
  brand: string;
  category: CategoryId;
  ean?: string | null;
  modelCode?: string | null;
  specs?: {
    ram?: string | null;
    storage?: string | null;
    screen?: string | null;
    cpu?: string | null;
  } | null;
  price: number;
  originalPrice: number;
  discountPct: number;
  installmentsText?: string | null;
  installmentsCount?: number | null;
  url: string;
  imageUrl?: string | null;
  inStock: boolean;
  isBestSeller?: boolean;
  bestSellerRank?: number | null;
}

export interface IngestResult {
  store: StoreId;
  items: RawIngestedProduct[];
  warnings: string[];
}

export interface IngestOptions {
  categories?: CategoryId[];
  limitPerCategory?: number;
}

const DEFAULT_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept-Language": "es-AR,es;q=0.9",
};

/**
 * Fetches text or JSON with timeout and standard browser-like headers.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      headers: { ...DEFAULT_HEADERS, ...(init.headers ?? {}) },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Computes rounded percentage discount from price and original list price.
 */
export function computeDiscountPct(
  price: number,
  originalPrice: number,
  explicitDiscount?: number | null
): { price: number; originalPrice: number; discountPct: number } {
  const cleanPrice = Math.round(price);
  const cleanOriginal = Math.max(Math.round(originalPrice || cleanPrice), cleanPrice);

  if (cleanOriginal > cleanPrice && cleanPrice > 0) {
    const pct = Math.round(((cleanOriginal - cleanPrice) / cleanOriginal) * 1000) / 10;
    return { price: cleanPrice, originalPrice: cleanOriginal, discountPct: pct };
  }

  if (explicitDiscount && explicitDiscount > 0 && explicitDiscount < 95 && cleanPrice > 0) {
    const inferredOriginal = Math.round(cleanPrice / (1 - explicitDiscount / 100));
    return {
      price: cleanPrice,
      originalPrice: inferredOriginal,
      discountPct: Math.round(explicitDiscount * 10) / 10,
    };
  }

  return { price: cleanPrice, originalPrice: cleanPrice, discountPct: 0 };
}
