import type { CategoryId, StoreId } from "@/lib/constants";
import {
  computeDiscountPct,
  fetchWithTimeout,
  type IngestOptions,
  type IngestResult,
  type RawIngestedProduct,
} from "./types";

export interface VtexInstallment {
  Value?: number;
  InterestRate?: number;
  NumberOfInstallments?: number;
}

export interface VtexCatalogProduct {
  productId?: string;
  productName?: string;
  brand?: string;
  productReference?: string;
  link?: string;
  linkText?: string;
  properties?: Array<{
    name?: string;
    originalName?: string;
    values?: string[];
  }>;
  items?: Array<{
    itemId?: string;
    ean?: string;
    referenceId?: Array<{ Key?: string; Value?: string }>;
    images?: Array<{ imageUrl?: string }>;
    sellers?: Array<{
      commertialOffer?: {
        Price?: number;
        ListPrice?: number;
        AvailableQuantity?: number;
        Installments?: VtexInstallment[];
      };
    }>;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export interface VtexCatalogStoreConfig {
  store: StoreId;
  label: string;
  baseUrl: string;
  mode: "catalog" | "intelligent-search";
  defaultBrand?: string;
  categories: Partial<Record<CategoryId, string>>;
}

export const VTEX_CATALOG_STORES: Record<
  "cetrogar" | "samsung" | "motorola",
  VtexCatalogStoreConfig
> = {
  cetrogar: {
    store: "cetrogar",
    label: "Cetrogar",
    baseUrl: "https://www.cetrogar.com.ar",
    mode: "intelligent-search",
    categories: {
      celulares:
        "category-1/tecnologia/category-2/celulares-y-accesorios/category-3/celulares",
      notebooks:
        "category-1/tecnologia/category-2/computacion/category-3/notebooks",
      "smart-tvs":
        "category-1/tecnologia/category-2/tv-y-video/category-3/smart-tv",
      audio: "category-1/tecnologia/category-2/audio/category-3/auriculares",
      consolas:
        "category-1/tecnologia/category-2/videojuegos/category-3/consolas",
    },
  },
  samsung: {
    store: "samsung",
    label: "Samsung Oficial",
    baseUrl: "https://shop.samsung.com/ar",
    mode: "catalog",
    defaultBrand: "Samsung",
    categories: {
      celulares: "C:/1/3/",
      notebooks: "C:/42/142/",
      "smart-tvs": "C:/2/11/",
      audio: "C:/74/91/",
    },
  },
  motorola: {
    store: "motorola",
    label: "Motorola Oficial",
    baseUrl: "https://www.motorola.com.ar",
    mode: "catalog",
    defaultBrand: "Motorola",
    categories: {
      celulares: "C:/1/",
      audio: "C:/3/11/",
    },
  },
};

/**
 * Extracts the highest interest-free installment plan from VTEX commertialOffer.
 */
export function extractBestNoInterestInstallment(
  installments?: VtexInstallment[]
): { text: string | null; count: number | null } {
  if (!Array.isArray(installments) || installments.length === 0) {
    return { text: null, count: null };
  }

  const zeroInterest = installments.filter(
    (ins) =>
      (ins.InterestRate ?? 1) === 0 &&
      (ins.NumberOfInstallments ?? 0) > 1 &&
      (ins.Value ?? 0) > 0
  );
  if (zeroInterest.length === 0) return { text: null, count: null };

  const best = zeroInterest.reduce((acc, cur) =>
    (cur.NumberOfInstallments ?? 0) > (acc.NumberOfInstallments ?? 0) ? cur : acc
  );

  const count = best.NumberOfInstallments ?? null;
  const val = best.Value ? Math.round(best.Value).toLocaleString("es-AR") : null;
  if (!count || !val) return { text: null, count: null };

  return {
    count,
    text: `${count} cuotas sin interés de $${val}`,
  };
}

function readVtexSpecValue(
  prod: VtexCatalogProduct,
  sku: NonNullable<VtexCatalogProduct["items"]>[number] | undefined,
  keys: string[]
): string | null {
  const lowerKeys = new Set(keys.map((k) => k.toLowerCase()));

  if (sku) {
    for (const k of keys) {
      const val = sku[k];
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === "string") {
        return val[0].trim();
      }
      if (typeof val === "string" && val.trim()) return val.trim();
    }
  }

  for (const k of keys) {
    const val = prod[k];
    if (Array.isArray(val) && val.length > 0 && typeof val[0] === "string") {
      return val[0].trim();
    }
    if (typeof val === "string" && val.trim()) return val.trim();
  }

  if (Array.isArray(prod.properties)) {
    for (const prop of prod.properties) {
      const propName = (prop.originalName || prop.name || "").trim().toLowerCase();
      if (lowerKeys.has(propName) && Array.isArray(prop.values) && prop.values[0]) {
        return prop.values[0].trim();
      }
    }
  }

  return null;
}

function extractVtexSpecs(
  prod: VtexCatalogProduct,
  sku: NonNullable<VtexCatalogProduct["items"]>[number] | undefined
): RawIngestedProduct["specs"] {
  let ram = readVtexSpecValue(prod, sku, ["Memoria RAM", "RAM"]);
  let storage = readVtexSpecValue(prod, sku, [
    "Almacenamiento",
    "Almacenamiento interno",
    "Memoria interna",
    "Storage Size",
    "Capacidad de almacenamiento",
  ]);
  const combo = readVtexSpecValue(prod, sku, ["Memoria"]);
  if (combo) {
    // Handles Samsung SKU strings like "4GB / 128GB" or "12GB / 256GB"
    const slashMatch = combo.match(/(\d+\s*(?:GB|TB))\s*\/\s*(\d+\s*(?:GB|TB))/i);
    if (slashMatch) {
      if (!ram) ram = slashMatch[1];
      if (!storage) storage = slashMatch[2];
    } else if (!storage) {
      storage = combo;
    }
  }
  const screen = readVtexSpecValue(prod, sku, [
    "Tamaño de Pantalla",
    "Tamaño de pantalla",
    "Tamaño de la pantalla",
    "Pantalla",
  ]);
  const cpu = readVtexSpecValue(prod, sku, ["Procesador"]);

  if (!ram && !storage && !screen && !cpu) return null;
  return { ram, storage, screen, cpu };
}

/**
 * Maps a raw VTEX product object into normalized RawIngestedProduct format.
 */
export function mapVtexProduct(
  prod: VtexCatalogProduct,
  store: StoreId,
  baseUrl: string,
  category: CategoryId,
  defaultBrand?: string
): RawIngestedProduct | null {
  const sku = prod.items?.[0];
  const offer = sku?.sellers?.[0]?.commertialOffer;
  const salePrice = offer?.Price ?? 0;
  const externalId = String(prod.productId || sku?.itemId || "").trim();
  const title = prod.productName?.trim();

  if (!externalId || !title || salePrice <= 0) return null;

  const listPrice = offer?.ListPrice ?? salePrice;
  const { price, originalPrice, discountPct } = computeDiscountPct(
    salePrice,
    listPrice
  );
  const installment = extractBestNoInterestInstallment(offer?.Installments);

  let productUrl = baseUrl;
  if (prod.link) {
    productUrl = prod.link.startsWith("http")
      ? prod.link
      : `${baseUrl}${prod.link}`;
  } else if (prod.linkText) {
    productUrl = `${baseUrl}/${prod.linkText}/p`;
  }

  const refId = sku?.referenceId?.find((r) => r.Value?.trim())?.Value?.trim();
  const prodRef = prod.productReference?.trim();
  const ean = sku?.ean?.trim() || null;
  // Prefer non-EAN manufacturer RefId (e.g. "91PBEA0013AR") over numeric EAN duplicates
  const modelCode =
    refId && refId !== ean
      ? refId
      : prodRef && prodRef !== ean
        ? prodRef
        : refId || prodRef || null;

  return {
    store,
    externalId,
    title,
    brand: prod.brand?.trim() || defaultBrand || "Genérica",
    category,
    ean,
    modelCode,
    specs: extractVtexSpecs(prod, sku),
    price,
    originalPrice,
    discountPct,
    installmentsText: installment.text,
    installmentsCount: installment.count,
    url: productUrl,
    imageUrl: sku?.images?.[0]?.imageUrl || null,
    inStock: (offer?.AvailableQuantity ?? 0) > 0,
  };
}

/**
 * Ingests products from any VTEX Catalog API store (Cetrogar, Samsung, Motorola).
 */
export async function ingestVtexCatalogStore(
  config: VtexCatalogStoreConfig,
  options: IngestOptions = {}
): Promise<IngestResult> {
  const limit = Math.min(options.limitPerCategory ?? 30, 50);
  const requested = options.categories ?? (Object.keys(config.categories) as CategoryId[]);
  const items: RawIngestedProduct[] = [];
  const warnings: string[] = [];

  for (const category of requested) {
    const filterValue = config.categories[category];
    if (!filterValue) continue;

    const url =
      config.mode === "intelligent-search"
        ? `${config.baseUrl}/api/io/_v/api/intelligent-search/product_search/trade-policy/1/${filterValue}?page=1&count=${limit}&sort=orders:desc`
        : `${config.baseUrl}/api/catalog_system/pub/products/search?fq=${encodeURIComponent(filterValue)}&_from=0&_to=${limit - 1}&O=OrderByTopSaleDESC`;

    try {
      const res = await fetchWithTimeout(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok && res.status !== 206) {
        warnings.push(`${config.label} (${category}): HTTP ${res.status}`);
        continue;
      }

      const raw = await res.json();
      const products: VtexCatalogProduct[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.products)
          ? raw.products
          : [];

      for (const prod of products) {
        const mapped = mapVtexProduct(
          prod,
          config.store,
          config.baseUrl,
          category,
          config.defaultBrand
        );
        if (mapped) items.push(mapped);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`${config.label} (${category}): ${msg}`);
    }
  }

  return { store: config.store, items, warnings };
}
