import type { DbExecutor } from "@/db";
import type { CategoryId } from "./constants";
import type { RawIngestedProduct } from "@/ingestors/types";

const KNOWN_BRANDS: Array<[RegExp, string]> = [
  [/\bsamsung\b/i, "Samsung"],
  [/\bmotorola|\bmoto\b/i, "Motorola"],
  [/\bapple\b|\biphone\b|\bmacbook\b|\bairpods\b/i, "Apple"],
  [/\bxiaomi\b|\bredmi\b|\bpoco\b/i, "Xiaomi"],
  [/\bsony\b|\bplaystation\b|\bps5\b|\bps4\b/i, "Sony"],
  [/\bnintendo\b/i, "Nintendo"],
  [/\bmicrosoft\b|\bxbox\b/i, "Microsoft"],
  [/\blenovo\b|\bideapad\b|\bthinkpad\b|\blegion\b/i, "Lenovo"],
  [/\bhp\b|\bhewlett\b|\bpavilion\b|\bvictus\b/i, "HP"],
  [/\basus\b|\brog\b|\btuf\b|\bvivobook\b|\bzenbook\b/i, "ASUS"],
  [/\bacer\b|\bnitro\b|\baspire\b/i, "Acer"],
  [/\bdell\b|\binspiron\b/i, "Dell"],
  [/\blg\b/i, "LG"],
  [/\btcl\b/i, "TCL"],
  [/\bphilips\b/i, "Philips"],
  [/\bhisense\b/i, "Hisense"],
  [/\bnoblex\b/i, "Noblex"],
  [/\bbgh\b/i, "BGH"],
  [/\bjbl\b/i, "JBL"],
  [/\blogitech\b/i, "Logitech"],
  [/\bhyperx\b/i, "HyperX"],
  [/\brazer\b/i, "Razer"],
  [/\bcorsair\b/i, "Corsair"],
  [/\bmarshall\b/i, "Marshall"],
  [/\bnubia\b|\btecno\b|\binfinix\b|\brealme\b|\bhonor\b/i, "Otros"],
];

const STOP_WORDS = new Set([
  "celular",
  "celulares",
  "smartphone",
  "liberado",
  "libre",
  "notebook",
  "laptop",
  "smart",
  "tv",
  "televisor",
  "led",
  "qled",
  "oled",
  "uhd",
  "fhd",
  "hd",
  "4k",
  "google",
  "android",
  "auricular",
  "auriculares",
  "headphone",
  "headphones",
  "bluetooth",
  "inalambrico",
  "inalambricos",
  "wireless",
  "gamer",
  "gaming",
  "consola",
  "de",
  "la",
  "el",
  "con",
  "para",
  "y",
  "en",
  "negro",
  "black",
  "blanco",
  "white",
  "azul",
  "blue",
  "gris",
  "gray",
  "grey",
  "silver",
  "plata",
  "verde",
  "green",
  "violeta",
  "gold",
  "dorado",
  "rosa",
  "pink",
  "nf",
  "nfc",
  "5g",
  "4g",
  "lte",
  "ram",
  "ssd",
  "hdd",
  "w11",
  "windows",
  "11",
  "nuevo",
  "nueva",
  "original",
]);

/**
 * Normalizes a brand name from store metadata and title fallback.
 */
export function normalizeBrand(rawBrand: string, title: string): string {
  const combined = `${rawBrand} ${title}`;
  for (const [pattern, canonical] of KNOWN_BRANDS) {
    if (pattern.test(rawBrand)) return canonical;
  }
  for (const [pattern, canonical] of KNOWN_BRANDS) {
    if (pattern.test(combined)) return canonical;
  }
  const clean = rawBrand.trim();
  if (!clean || clean.toLowerCase() === "genérica") return "Otras";
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

/**
 * Validates and normalizes an EAN/GTIN barcode (8-14 digits).
 */
export function cleanEan(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 8 && digits.length <= 14 && !/^0+$/.test(digits)) {
    return digits;
  }
  return null;
}

/**
 * Extracts normalized distinguishing tokens (storage, screen size, model tokens).
 */
export function extractSpecs(
  title: string,
  category: CategoryId,
  modelCode?: string | null
): { modelSignature: string; specs: Record<string, string> } {
  const normalized = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/(\d+)\s*(gb|tb)\b/g, "$1$2")
    .replace(/(\d{2})\s*(?:pulgadas|''|")/g, "$1in")
    .replace(/[^a-z0-9.\-]+/g, " ")
    .trim();

  const specs: Record<string, string> = {};
  const storageMatches = normalized.match(/\b\d+(?:gb|tb)\b/g);
  if (storageMatches) {
    specs.storage = [...new Set(storageMatches)].sort().join("+");
  }
  const screenMatch = normalized.match(/\b\d{2}in\b/);
  if (screenMatch) {
    specs.screen = screenMatch[0];
  }

  const tokens = normalized
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  if (modelCode && modelCode.trim().length >= 3) {
    const cleanModel = modelCode
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    if (cleanModel && !/^\d{5,7}$/.test(cleanModel)) {
      specs.model = cleanModel;
    }
  }

  // Keep up to 5 meaningful model/spec tokens for fuzzy key stability
  const sigTokens = tokens.slice(0, 5);
  if (specs.storage && !sigTokens.includes(specs.storage)) {
    sigTokens.push(specs.storage);
  }
  if (category === "smart-tvs" && specs.screen && !sigTokens.includes(specs.screen)) {
    sigTokens.push(specs.screen);
  }

  return {
    modelSignature: sigTokens.join("-"),
    specs,
  };
}

/**
 * Builds the canonical matching key and normalized attributes for an ingested product.
 */
export function normalizeProduct(item: RawIngestedProduct): {
  canonicalKey: string;
  ean: string | null;
  brand: string;
  modelCode: string | null;
  specsJson: string;
} {
  const brand = normalizeBrand(item.brand, item.title);
  const ean = cleanEan(item.ean);
  const { modelSignature, specs } = extractSpecs(
    item.title,
    item.category,
    item.modelCode
  );

  const canonicalKey = ean
    ? `ean:${ean}`
    : `cat:${item.category}|brand:${brand.toLowerCase()}|sig:${modelSignature || item.externalId}`;

  return {
    canonicalKey,
    ean,
    brand,
    modelCode: specs.model ?? (item.modelCode?.trim() || null),
    specsJson: JSON.stringify(specs),
  };
}

function tokenizeModel(title: string, brand: string): string[] {
  const brandLower = brand.toLowerCase();
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/(\d+)\s*(gb|tb)\b/g, "$1$2")
    .replace(/[^a-z0-9\-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2 && t !== brandLower && !STOP_WORDS.has(t));
}

/**
 * Finds an existing canonical_products.id when a listing lacks an EAN
 * (e.g. Mercado Libre search results), requiring matching storage/screen specs
 * and strong model token overlap within the same category and brand.
 */
export async function findExistingCanonicalId(
  db: DbExecutor,
  category: CategoryId,
  brand: string,
  title: string,
  specsJson: string
): Promise<number | null> {
  if (brand === "Otras" || brand === "Genérica") return null;
  const targetSpecs = JSON.parse(specsJson) as Record<string, string>;
  const targetTokens = new Set(tokenizeModel(title, brand));
  if (targetTokens.size === 0) return null;

  const res = await db.execute({
    sql: "SELECT id, title, specs_json FROM canonical_products WHERE category = ? AND brand = ?",
    args: [category, brand],
  });
  const candidates = res.rows as unknown as Array<{
    id: number;
    title: string;
    specs_json: string | null;
  }>;

  let bestId: number | null = null;
  let bestScore = 0;

  for (const cand of candidates) {
    const candSpecs = cand.specs_json
      ? (JSON.parse(cand.specs_json) as Record<string, string>)
      : {};

    // Never match different storage capacities or TV screen sizes
    if (
      targetSpecs.storage &&
      candSpecs.storage &&
      targetSpecs.storage !== candSpecs.storage
    ) {
      continue;
    }
    if (
      category === "smart-tvs" &&
      targetSpecs.screen &&
      candSpecs.screen &&
      targetSpecs.screen !== candSpecs.screen
    ) {
      continue;
    }

    const candTokens = tokenizeModel(cand.title, brand);
    let overlap = 0;
    let hasAlphanumModelMatch = false;

    for (const tok of candTokens) {
      if (targetTokens.has(tok)) {
        overlap++;
        if (/[a-z]/.test(tok) && /\d/.test(tok) && tok.length >= 3) {
          hasAlphanumModelMatch = true;
        }
      }
    }

    if ((overlap >= 2 || (overlap >= 1 && hasAlphanumModelMatch)) && overlap > bestScore) {
      bestScore = overlap;
      bestId = Number(cand.id);
    }
  }

  return bestId;
}
