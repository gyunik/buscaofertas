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
  "telefono",
  "liberado",
  "libre",
  "notebook",
  "notebooks",
  "laptop",
  "smart",
  "tv",
  "televisor",
  "led",
  "qled",
  "uhd",
  "fhd",
  "hd",
  "4k",
  "8k",
  "crystal",
  "vision",
  "hdr",
  "google",
  "android",
  "tizen",
  "webos",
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
  "juegos",
  "consola",
  "con",
  "sin",
  "de",
  "la",
  "el",
  "los",
  "las",
  "para",
  "por",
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
  "plateado",
  "plata",
  "verde",
  "green",
  "violeta",
  "gold",
  "dorado",
  "rosa",
  "pink",
  "claro",
  "oscuro",
  "titanium",
  "navy",
  "orange",
  "bordeaux",
  "charcoal",
  "awesome",
  "color",
  "pantalla",
  "dual",
  "sim",
  "microfono",
  "nf",
  "nfc",
  "lte",
  "ram",
  "rom",
  "ssd",
  "hdd",
  "nvme",
  "ddr4",
  "ddr5",
  "lpddr5",
  "lpddr5x",
  "pcie",
  "ips",
  "tactil",
  "touch",
  "win",
  "w11",
  "w11h",
  "win11",
  "windows",
  "home",
  "nuevo",
  "nueva",
  "original",
  "edicion",
  "version",
  "amd",
  "intel",
  "radeon",
  "geforce",
  "rtx",
  "graficos",
  "controlador",
  "multiplataforma",
  "cable",
  "auxiliar",
  "teclado",
  "ingles",
  "espanol",
  "mochila",
  "bundle",
  "wifi",
  "wi-fi",
  "ai",
  "gb",
  "tb",
]);

/**
 * Tokens that represent distinct hardware sub-models or product lines.
 * If one title has any of these and the other does not, they are different products.
 */
const STRICT_VARIANT_TOKENS = new Set([
  "pro",
  "max",
  "plus",
  "ultra",
  "mini",
  "lite",
  "fe",
  "se",
  "neo",
  "fusion",
  "fold",
  "flip",
  "air",
  "go",
  "oled",
  "digital",
  "standard",
  "wired",
  "loq",
  "thinkpad",
  "ideapad",
  "zenbook",
  "vivobook",
  "omnibook",
  "expertbook",
  "tuf",
  "rog",
  "quantum",
  "tune",
  "wave",
  "beam",
  "endurance",
  "race",
  "buds",
  "flex",
  "vibe",
  "live",
  "tour",
  "reflect",
  "razr",
  "edge",
  "poco",
]);

const TV_STANDARD_SIZES =
  /\b(24|32|40|42|43|48|50|55|58|60|65|70|75|77|85|86|98)\b/g;

const STORAGE_CAPACITIES = new Set([
  "32gb",
  "64gb",
  "128gb",
  "256gb",
  "512gb",
  "825gb",
  "1tb",
  "2tb",
  "4tb",
]);

const RAM_CAPACITIES = new Set([
  "2gb",
  "3gb",
  "4gb",
  "6gb",
  "8gb",
  "12gb",
  "16gb",
  "24gb",
  "32gb",
]);

function normalizeTitleText(title: string, category: CategoryId): string {
  let text = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bpro\s*\+/g, "pro plus")
    .replace(/\bplus\s*\+/g, "plus")
    .replace(/\bplay\s*station\s*5\b|\bps\s*5\b/g, "ps5")
    .replace(/\bplay\s*station\s*4\b|\bps\s*4\b/g, "ps4")
    .replace(/\busb\s*-?\s*c\b/g, "usbc")
    .replace(/\bwi\s*-?\s*fi\b/g, "wifi");

  // Expand compact RAM/Storage notation like "8/256", "4 + 128 Gb", "16GB /1T", "4 256"
  text = text
    .replace(
      /\b(2|3|4|6|8|12|16|24|32)\s*(?:gb)?\s*[\/+]\s*(32|64|128|256|512)\s*(?:gb)?\b/g,
      "$1gb $2gb"
    )
    .replace(
      /\b(4|6|8|12|16|24|32)\s*(?:gb)?\s*[\/+]\s*(1|2|4)\s*(?:tb|t)\b/g,
      "$1gb $2tb"
    )
    .replace(
      /\b(3|4|6|8|12|16)\s+(64|128|256|512)\b(?!\s*(?:gb|tb|hz|px|mp|mpx|mah|w|in)\b)/g,
      "$1gb $2gb"
    )
    .replace(/(\d+)\s*(gb|tb|mm|hz|mah|mp|mpx|fps)\b/g, "$1$2")
    .replace(/(\d+)\s*w\b/g, "$1w")
    .replace(/(?:\/|\s)(1|2|4)\s*t\b/g, " $1tb")
    .replace(/(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:pulgadas|pulg|''|"|”|“)\b/g, (_m, n) => `${n.replace(",", ".")}in`)
    .replace(/(\d{1,2}(?:[.,]\d{1,2})?)(?:''|"|”|“)/g, (_m, n) => `${n.replace(",", ".")}in`);

  // Normalize CPU families in notebooks so "AMD R5" matches "Ryzen 5" and "Core i5" matches "Core 5"
  if (category === "notebooks") {
    text = text
      .replace(/\bcore\s*ultra\s*([579])\b/g, "ultra$1")
      .replace(/\bcore\s*i?([3579])\b/g, "core$1")
      .replace(/\bi([3579])(?:\s|-|\b)/g, "core$1 ")
      .replace(/\bryzen\s*ai\s*([3579])\b/g, "ryzenai$1")
      .replace(/\bryzen\s*([3579])\b/g, "ryzen$1")
      .replace(/\br([3579])\b/g, "ryzen$1");
  }

  return text.replace(/[^a-z0-9.\-]+/g, " ").trim();
}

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

function mergeExplicitSpecs(
  specs: Record<string, string>,
  category: CategoryId,
  explicitSpecs?: RawIngestedProduct["specs"]
): void {
  if (!explicitSpecs) return;

  if (!specs.storage && explicitSpecs.storage) {
    const norm = normalizeTitleText(explicitSpecs.storage, category);
    const m = norm.match(/\b\d+(?:gb|tb)\b/);
    if (m && STORAGE_CAPACITIES.has(m[0])) specs.storage = m[0];
  }

  if (!specs.ram && explicitSpecs.ram) {
    const norm = normalizeTitleText(explicitSpecs.ram, category);
    const m = norm.match(/\b\d+gb\b/);
    if (m && (RAM_CAPACITIES.has(m[0]) || (category === "notebooks" && m[0] === "64gb"))) {
      specs.ram = m[0];
    }
  }

  if (!specs.screen && explicitSpecs.screen) {
    const norm = normalizeTitleText(explicitSpecs.screen, category);
    const explicitIn = norm.match(/\b(\d{1,2}(?:\.\d{1,2})?)in\b/);
    if (explicitIn) {
      specs.screen = `${explicitIn[1]}in`;
    } else if (category === "smart-tvs") {
      const bare = norm.match(TV_STANDARD_SIZES);
      if (bare?.[0]) specs.screen = `${bare[0]}in`;
    } else if (category === "notebooks") {
      const nb = norm.match(/\b(13\.3|14|15\.6|15|16|17\.3)\b/);
      if (nb) specs.screen = `${nb[1]}in`;
    }
  }

  if (category === "notebooks" && !specs.cpu && explicitSpecs.cpu) {
    const norm = normalizeTitleText(explicitSpecs.cpu, category);
    const cpuMatch = norm.match(
      /\b(core[3579]|ultra[579]|ryzen(?:ai)?[3579]|celeron|pentium|athlon|m[1-5])\b/
    );
    if (cpuMatch) specs.cpu = cpuMatch[1];
  }
}

/**
 * Extracts normalized distinguishing tokens (storage, ram, screen size, cpu, model tokens).
 */
export function extractSpecs(
  title: string,
  category: CategoryId,
  modelCode?: string | null,
  explicitSpecs?: RawIngestedProduct["specs"]
): { modelSignature: string; specs: Record<string, string> } {
  const normalized = normalizeTitleText(title, category);
  const specs: Record<string, string> = {};

  const capMatches = normalized.match(/\b\d+(?:gb|tb)\b/g);
  if (capMatches) {
    const storages: string[] = [];
    const rams: string[] = [];
    for (const cap of capMatches) {
      if (category === "notebooks" && cap === "64gb") {
        rams.push(cap);
      } else if (STORAGE_CAPACITIES.has(cap)) {
        storages.push(cap);
      } else if (RAM_CAPACITIES.has(cap)) {
        rams.push(cap);
      }
    }
    if (storages.length > 0) {
      // Pick the largest storage capacity so e.g. 512gb wins if 64gb also appears
      specs.storage = [...new Set(storages)].sort().at(-1)!;
    }
    if (rams.length > 0) {
      specs.ram = [...new Set(rams)].sort().at(-1)!;
    }
  }

  if (category === "smart-tvs") {
    const explicitScreen = normalized.match(/\b(\d{2})in\b/);
    if (explicitScreen) {
      specs.screen = `${explicitScreen[1]}in`;
    } else {
      const bareSizes = normalized.match(TV_STANDARD_SIZES);
      if (bareSizes && bareSizes.length > 0) {
        specs.screen = `${bareSizes[0]}in`;
      }
    }
  } else if (category === "notebooks") {
    const nbScreen = normalized.match(/\b(13\.3|14|15\.6|15|16|17\.3)in\b/);
    if (nbScreen) {
      specs.screen = `${nbScreen[1]}in`;
    }
    const cpuMatch = normalized.match(
      /\b(core[3579]|ultra[579]|ryzen(?:ai)?[3579]|celeron|pentium|athlon|m[1-5])\b/
    );
    if (cpuMatch) {
      specs.cpu = cpuMatch[1];
    }
  }

  mergeExplicitSpecs(specs, category, explicitSpecs);

  const tokens = normalized
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  if (modelCode && modelCode.trim().length >= 3) {
    const cleanModel = modelCode.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (cleanModel && !/^\d{5,7}$/.test(cleanModel)) {
      specs.model = cleanModel;
    }
  }

  // Keep up to 7 meaningful model/spec tokens for fuzzy key stability
  const sigTokens = tokens.slice(0, 7);
  if (specs.ram && !sigTokens.includes(specs.ram)) {
    sigTokens.push(specs.ram);
  }
  if (specs.storage && !sigTokens.includes(specs.storage)) {
    sigTokens.push(specs.storage);
  }
  if (specs.cpu && !sigTokens.includes(specs.cpu)) {
    sigTokens.push(specs.cpu);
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
  fallbackKey: string;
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
    item.modelCode,
    item.specs
  );

  const fallbackKey = `cat:${item.category}|brand:${brand.toLowerCase()}|sig:${modelSignature || item.externalId}`;
  const canonicalKey = ean ? `ean:${ean}` : fallbackKey;

  return {
    canonicalKey,
    fallbackKey,
    ean,
    brand,
    modelCode: specs.model ?? (item.modelCode?.trim() || null),
    specsJson: JSON.stringify(specs),
  };
}

const NON_MODEL_SPEC_TOKEN =
  /^(?:\d+(?:gb|tb|in|hz|mp|mpx|mah|w|mm|fps)|[45]g|w1[01]h?|win1[01]|\d+\.\d+in|\d{3,4}x\d{3,4}|20[12]\d|core[3579]|ultra[579]|ryzen(?:ai)?[3579]|\d{3,4}[uhpvx]{1,2}|[345]0[56789]0|[68]\d0m|v\d+)$/;

interface ParsedModelTokens {
  variants: Set<string>;
  skus: Set<string>;
  numTokens: Set<string>;
  wordTokens: Set<string>;
  has4g: boolean;
  has5g: boolean;
  hasBluetooth: boolean;
}

function parseModelTokens(
  title: string,
  brand: string,
  category: CategoryId,
  specs: Record<string, string>
): ParsedModelTokens {
  const brandLower = brand.toLowerCase();
  const norm = normalizeTitleText(title, category);
  const rawTokens = norm.split(/\s+/).filter(Boolean);

  const variants = new Set<string>();
  const skus = new Set<string>();
  const numTokens = new Set<string>();
  const wordTokens = new Set<string>();
  let has4g = false;
  let has5g = false;
  let hasBluetooth = false;

  const tvScreenNum =
    category === "smart-tvs" && specs.screen
      ? specs.screen.replace("in", "")
      : null;

  for (const raw of rawTokens) {
    if (raw === "4g") has4g = true;
    if (raw === "5g") has5g = true;
    if (raw === "bluetooth" || /\bbt$/.test(raw)) hasBluetooth = true;

    // Preserve hyphen-stripped SKU codes like 15-fc0251la -> 15fc0251la, mh-tws33 -> mhtws33
    const joined = raw.replace(/-/g, "");
    if (
      joined.length >= 6 &&
      /[a-z]/.test(joined) &&
      /\d/.test(joined) &&
      !NON_MODEL_SPEC_TOKEN.test(joined)
    ) {
      skus.add(joined);
    }

    const parts = raw.split("-").filter(Boolean);
    for (const part of parts) {
      if (part === brandLower || part === "moto" || part === "redmi") {
        // Brand aliases ("Xiaomi Note 15" vs "Xiaomi Redmi Note 15", "Moto G15" vs "Motorola G15")
        continue;
      }
      if (STRICT_VARIANT_TOKENS.has(part)) {
        variants.add(part);
      }
      if (
        part.length < 1 ||
        STOP_WORDS.has(part) ||
        NON_MODEL_SPEC_TOKEN.test(part) ||
        (tvScreenNum && part === tvScreenNum)
      ) {
        continue;
      }

      if (/\d/.test(part)) {
        // Ignore pure single-digit noise in notebooks like "1" unless paired, wait: keep "3","5","7" for Slim 3 / Book 4 / PS5
        numTokens.add(part);
      } else if (part.length >= 2) {
        wordTokens.add(part);
      }
    }
  }

  return { variants, skus, numTokens, wordTokens, has4g, has5g, hasBluetooth };
}

function skuMatchesOrSubstring(token: string, skus: Set<string>): boolean {
  for (const sku of skus) {
    if (sku === token) return true;
    if (sku.startsWith(token) || token.startsWith(sku)) return true;
    if (token.length >= 4 && /[a-z]/.test(token) && /\d/.test(token) && sku.includes(token)) {
      return true;
    }
  }
  return false;
}

function tokenMatchesSkuOrSet(
  token: string,
  otherNums: Set<string>,
  otherSkus: Set<string>
): boolean {
  if (otherNums.has(token)) return true;
  if (skuMatchesOrSubstring(token, otherSkus)) return true;
  if (token.length >= 6 && /[a-z]/.test(token) && /\d/.test(token)) {
    for (const other of otherNums) {
      if (other.length >= 4 && /[a-z]/.test(other) && /\d/.test(other) && token.includes(other)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Evaluates whether two product titles/specs in the same category and brand represent
 * the same exact hardware model.
 */
export function areProductsCompatible(
  category: CategoryId,
  brand: string,
  titleA: string,
  specsA: Record<string, string>,
  titleB: string,
  specsB: Record<string, string>
): { compatible: boolean; score: number } {
  // 1. Hard spec checks
  if (category === "celulares") {
    if (!specsA.storage || !specsB.storage || specsA.storage !== specsB.storage) {
      return { compatible: false, score: 0 };
    }
    if (!specsA.ram || !specsB.ram || specsA.ram !== specsB.ram) {
      return { compatible: false, score: 0 };
    }
  } else if (category === "notebooks") {
    if (!specsA.storage || !specsB.storage || specsA.storage !== specsB.storage) {
      return { compatible: false, score: 0 };
    }
    if (!specsA.ram || !specsB.ram || specsA.ram !== specsB.ram) {
      return { compatible: false, score: 0 };
    }
    if (!specsA.cpu || !specsB.cpu || specsA.cpu !== specsB.cpu) {
      return { compatible: false, score: 0 };
    }
    if (specsA.screen && specsB.screen) {
      const diff = Math.abs(parseFloat(specsA.screen) - parseFloat(specsB.screen));
      if (diff >= 0.8) return { compatible: false, score: 0 };
    }
  } else {
    if (specsA.storage && specsB.storage && specsA.storage !== specsB.storage) {
      return { compatible: false, score: 0 };
    }
    if (specsA.ram && specsB.ram && specsA.ram !== specsB.ram) {
      return { compatible: false, score: 0 };
    }
  }

  if (category === "smart-tvs") {
    if (specsA.screen && specsB.screen && specsA.screen !== specsB.screen) {
      return { compatible: false, score: 0 };
    }
    if ((specsA.screen && !specsB.screen) || (!specsA.screen && specsB.screen)) {
      return { compatible: false, score: 0 };
    }
  }

  const a = parseModelTokens(titleA, brand, category, specsA);
  const b = parseModelTokens(titleB, brand, category, specsB);

  // 2. Strict variant / line symmetry (pro, max, ultra, fusion, go, loq, wired, etc.)
  for (const v of a.variants) {
    if (!b.variants.has(v)) return { compatible: false, score: 0 };
  }
  for (const v of b.variants) {
    if (!a.variants.has(v)) return { compatible: false, score: 0 };
  }
  if ((a.has4g && b.has5g) || (a.has5g && b.has4g)) {
    return { compatible: false, score: 0 };
  }
  if (
    (a.variants.has("wired") && b.hasBluetooth) ||
    (b.variants.has("wired") && a.hasBluetooth)
  ) {
    return { compatible: false, score: 0 };
  }

  // 3. Manufacturer SKU conflict check (e.g. 15fc0251la vs 15fd0331la, m1502ua vs m1502naq)
  if (a.skus.size > 0 && b.skus.size > 0) {
    let anySkuMatch = false;
    for (const skuA of a.skus) {
      if (skuMatchesOrSubstring(skuA, b.skus)) {
        anySkuMatch = true;
        break;
      }
    }
    if (!anySkuMatch) {
      return { compatible: false, score: 0 };
    }
  }

  // 4. Model number token check (prevents 15 vs 17, s25 vs s26, a15 vs a16, 520 vs 520c)
  let sharedNums = 0;
  let sharedStrongNums = 0;
  let conflictingShortNums = 0;

  for (const numA of a.numTokens) {
    const matched = tokenMatchesSkuOrSet(numA, b.numTokens, b.skus);
    if (matched) {
      sharedNums++;
      if (numA.length >= 3 || (/[a-z]/.test(numA) && /\d/.test(numA))) {
        sharedStrongNums++;
      }
    } else if (numA.length <= 5) {
      conflictingShortNums++;
    }
  }

  for (const numB of b.numTokens) {
    const matched = tokenMatchesSkuOrSet(numB, a.numTokens, a.skus);
    if (!matched && numB.length <= 5) {
      conflictingShortNums++;
    }
  }

  if (conflictingShortNums > 0) {
    return { compatible: false, score: 0 };
  }

  if ((a.numTokens.size > 0) !== (b.numTokens.size > 0)) {
    return { compatible: false, score: 0 };
  }

  let sharedWords = 0;
  for (const w of a.wordTokens) {
    if (b.wordTokens.has(w)) sharedWords++;
  }

  if (a.numTokens.size > 0 && b.numTokens.size > 0) {
    if (sharedNums === 0) return { compatible: false, score: 0 };
    if (sharedWords === 0 && sharedStrongNums === 0 && a.skus.size === 0) {
      return { compatible: false, score: 0 };
    }
    return { compatible: true, score: sharedNums * 3 + sharedWords };
  }

  // Products without numeric model tokens (e.g. "Nintendo Switch OLED")
  if (sharedWords >= 2) {
    return { compatible: true, score: sharedWords };
  }
  return { compatible: false, score: 0 };
}

/**
 * Finds an existing canonical_products.id when a listing lacks an EAN
 * (e.g. Mercado Libre search results), requiring matching specs, symmetric
 * hardware variants, and non-conflicting model numbers within category and brand.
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

    const match = areProductsCompatible(
      category,
      brand,
      title,
      targetSpecs,
      cand.title,
      candSpecs
    );

    if (match.compatible && match.score > bestScore) {
      bestScore = match.score;
      bestId = Number(cand.id);
    }
  }

  return bestId;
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

const GET_CANONICAL_BY_KEY_SQL =
  "SELECT id, category, brand, title, specs_json FROM canonical_products WHERE canonical_key = ?";

/**
 * Resolves or creates the canonical_products.id for a normalized listing,
 * guarding against dirty store EANs and key collisions with incompatible models.
 */
export async function resolveCanonicalId(
  db: DbExecutor,
  params: {
    category: CategoryId;
    brand: string;
    title: string;
    externalId: string;
    ean: string | null;
    canonicalKey: string;
    fallbackKey: string;
    modelCode: string | null;
    specsJson: string;
    imageUrl?: string | null;
    now: string;
  }
): Promise<number | null> {
  const targetSpecs = JSON.parse(params.specsJson) as Record<string, string>;

  if (params.ean) {
    const existingRes = await db.execute({
      sql: GET_CANONICAL_BY_KEY_SQL,
      args: [params.canonicalKey],
    });
    const existing = existingRes.rows[0] as unknown as
      | {
          id: number;
          category: CategoryId;
          brand: string;
          title: string;
          specs_json: string | null;
        }
      | undefined;

    if (existing) {
      const existingSpecs = existing.specs_json
        ? (JSON.parse(existing.specs_json) as Record<string, string>)
        : {};
      const match =
        existing.category === params.category &&
        existing.brand === params.brand &&
        areProductsCompatible(
          params.category,
          params.brand,
          params.title,
          targetSpecs,
          existing.title,
          existingSpecs
        ).compatible;

      if (match) {
        return Number(existing.id);
      }
      // Dirty EAN collision (e.g. store assigned same EAN to 50" and 98" TVs); fall through to fuzzy match
    } else {
      await db.execute({
        sql: UPSERT_CANONICAL_SQL,
        args: [
          params.canonicalKey,
          params.ean,
          params.brand,
          params.category,
          params.title,
          params.modelCode,
          params.specsJson,
          params.imageUrl ?? null,
          params.now,
        ],
      });
      const createdRes = await db.execute({
        sql: "SELECT id FROM canonical_products WHERE canonical_key = ?",
        args: [params.canonicalKey],
      });
      const created = createdRes.rows[0] as unknown as { id: number } | undefined;
      return created ? Number(created.id) : null;
    }
  }

  const matchedId = await findExistingCanonicalId(
    db,
    params.category,
    params.brand,
    params.title,
    params.specsJson
  );
  if (matchedId !== null) {
    return matchedId;
  }

  let keyToUse = params.fallbackKey;
  const conflictRes = await db.execute({
    sql: GET_CANONICAL_BY_KEY_SQL,
    args: [keyToUse],
  });
  const conflict = conflictRes.rows[0] as unknown as
    | { id: number; title: string; specs_json: string | null }
    | undefined;
  if (conflict) {
    const conflictSpecs = conflict.specs_json
      ? (JSON.parse(conflict.specs_json) as Record<string, string>)
      : {};
    const compatible = areProductsCompatible(
      params.category,
      params.brand,
      params.title,
      targetSpecs,
      conflict.title,
      conflictSpecs
    ).compatible;
    if (!compatible) {
      keyToUse = `${params.fallbackKey}|id:${params.externalId}`;
    }
  }

  await db.execute({
    sql: UPSERT_CANONICAL_SQL,
    args: [
      keyToUse,
      params.ean,
      params.brand,
      params.category,
      params.title,
      params.modelCode,
      params.specsJson,
      params.imageUrl ?? null,
      params.now,
    ],
  });

  const cRes = await db.execute({
    sql: "SELECT id FROM canonical_products WHERE canonical_key = ?",
    args: [keyToUse],
  });
  const cRow = cRes.rows[0] as unknown as { id: number } | undefined;
  return cRow ? Number(cRow.id) : null;
}
