export const CATEGORIES = [
  { id: "celulares", label: "Celulares", meliId: "MLA1055" },
  { id: "notebooks", label: "Notebooks", meliId: "MLA1652" },
  { id: "smart-tvs", label: "Smart TVs", meliId: "MLA1002" },
  { id: "audio", label: "Audio y Auriculares", meliId: "MLA3697" },
  { id: "consolas", label: "Consolas y Gaming", meliId: "MLA438566" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const STORES = [
  { id: "mercadolibre", label: "Mercado Libre", color: "#FFE600" },
  { id: "fravega", label: "Frávega", color: "#7B2CBF" },
  { id: "oncity", label: "On City", color: "#00B4D8" },
  { id: "cetrogar", label: "Cetrogar", color: "#EF4444" },
  { id: "samsung", label: "Samsung Oficial", color: "#3B82F6" },
  { id: "motorola", label: "Motorola Oficial", color: "#6366F1" },
] as const;

export type StoreId = (typeof STORES)[number]["id"];

export type VeracityStatus =
  | "verified_deal"
  | "shared_promo"
  | "market_price"
  | "single_store"
  | "no_discount";

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, (typeof CATEGORIES)[number]>;

export const STORE_MAP = Object.fromEntries(
  STORES.map((s) => [s.id, s])
) as Record<StoreId, (typeof STORES)[number]>;
