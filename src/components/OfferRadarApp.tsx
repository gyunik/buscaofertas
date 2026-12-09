"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Info,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { CATEGORIES, STORES } from "@/lib/constants";
import type { ProductsResponse } from "@/lib/queries";
import { ProductCard } from "./ProductCard";
import { AnimatedFlameLogo } from "./AnimatedFlameLogo";

const DISCOUNT_PRESETS = [0, 10, 20, 30, 40];

interface FilterPanelsProps {
  onlyVerified: boolean;
  setOnlyVerified: React.Dispatch<React.SetStateAction<boolean>>;
  onlyBestSellers: boolean;
  setOnlyBestSellers: React.Dispatch<React.SetStateAction<boolean>>;
  minDiscount: number;
  setMinDiscount: React.Dispatch<React.SetStateAction<number>>;
  minPrice: string;
  setMinPrice: React.Dispatch<React.SetStateAction<string>>;
  maxPrice: string;
  setMaxPrice: React.Dispatch<React.SetStateAction<string>>;
  store: string;
  setStore: React.Dispatch<React.SetStateAction<string>>;
  brand: string;
  setBrand: React.Dispatch<React.SetStateAction<string>>;
  brands: string[];
  countsByStore: Record<string, number>;
  onReset: () => void;
}

function FilterPanels({
  onlyVerified,
  setOnlyVerified,
  onlyBestSellers,
  setOnlyBestSellers,
  minDiscount,
  setMinDiscount,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  store,
  setStore,
  brand,
  setBrand,
  brands,
  countsByStore,
  onReset,
}: FilterPanelsProps) {
  return (
    <>
      {/* Toggle Switches */}
      <div className="space-y-2.5 rounded-lg border border-black/10 bg-white p-4 shadow-xs">
        <button
          onClick={() => setOnlyVerified((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-xs font-semibold text-gray-800">
            <CheckCircle2 className="h-4 w-4 text-[#00a650]" />
            Solo ofertas verificadas
          </span>
          <span
            className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
              onlyVerified ? "bg-[#00a650]" : "bg-gray-300"
            }`}
          >
            <span
              className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                onlyVerified ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </span>
        </button>

        <div className="border-t border-gray-100 pt-2.5">
          <button
            onClick={() => setOnlyBestSellers((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="flex items-center gap-2 text-xs font-semibold text-gray-800">
              <Award className="h-4 w-4 text-[#ff7733]" />
              Top Más Vendidos (MeLi)
            </span>
            <span
              className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                onlyBestSellers ? "bg-[#ff7733]" : "bg-gray-300"
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                  onlyBestSellers ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Discount Filter */}
      <div className="rounded-lg border border-black/10 bg-white p-4 shadow-xs">
        <h2 className="mb-2.5 text-sm font-semibold text-gray-900">
          Descuento mínimo
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {DISCOUNT_PRESETS.map((pct) => (
            <button
              key={pct}
              onClick={() => setMinDiscount(pct)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                minDiscount === pct
                  ? "bg-[#3483fa] text-white"
                  : "border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              {pct === 0 ? "Todos" : `≥ ${pct}%`}
            </button>
          ))}
        </div>
        <input
          type="number"
          min={0}
          max={95}
          value={minDiscount || ""}
          onChange={(e) => setMinDiscount(Number(e.target.value) || 0)}
          placeholder="% exacto (ej. 15)"
          className="mt-2.5 w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs text-gray-800 focus:border-[#3483fa] focus:outline-none"
        />
      </div>

      {/* Price Range */}
      <div className="rounded-lg border border-black/10 bg-white p-4 shadow-xs">
        <h2 className="mb-2.5 text-sm font-semibold text-gray-900">Precio</h2>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Mínimo"
            className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs text-gray-800 focus:border-[#3483fa] focus:outline-none"
          />
          <span className="text-gray-400">-</span>
          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Máximo"
            className="w-full rounded-md border border-gray-200 px-2.5 py-1.5 text-xs text-gray-800 focus:border-[#3483fa] focus:outline-none"
          />
        </div>
      </div>

      {/* Store Filter */}
      <div className="rounded-lg border border-black/10 bg-white p-4 shadow-xs">
        <h2 className="mb-2.5 text-sm font-semibold text-gray-900">Tienda</h2>
        <ul className="space-y-1 text-xs">
          <li>
            <button
              onClick={() => setStore("all")}
              className={`w-full rounded px-2 py-1 text-left transition ${
                store === "all"
                  ? "bg-blue-50 font-semibold text-[#3483fa]"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              Todas las tiendas
            </button>
          </li>
          {STORES.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => setStore(s.id)}
                className={`flex w-full items-center justify-between rounded px-2 py-1 text-left transition ${
                  store === s.id
                    ? "bg-blue-50 font-semibold text-[#3483fa]"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <span>{s.label}</span>
                <span className="text-[11px] text-gray-400">
                  ({countsByStore[s.id] ?? 0})
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Brand Filter */}
      <div className="rounded-lg border border-black/10 bg-white p-4 shadow-xs">
        <h2 className="mb-2.5 text-sm font-semibold text-gray-900">Marca</h2>
        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 focus:border-[#3483fa] focus:outline-none"
        >
          <option value="all">Todas las marcas</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <button
          onClick={onReset}
          className="mt-3 w-full text-center text-xs font-medium text-[#3483fa] hover:underline"
        >
          Limpiar todos los filtros
        </button>
      </div>
    </>
  );
}

export function OfferRadarApp({
  initialData,
}: {
  initialData: ProductsResponse;
}) {
  const [data, setData] = useState<ProductsResponse>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const [category, setCategory] = useState("all");
  const [brand, setBrand] = useState("all");
  const [store, setStore] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minDiscount, setMinDiscount] = useState(0);
  const [q, setQ] = useState("");
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [onlyBestSellers, setOnlyBestSellers] = useState(false);
  const [sort, setSort] = useState("discount_desc");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFiltersCount =
    (category !== "all" ? 1 : 0) +
    (brand !== "all" ? 1 : 0) +
    (store !== "all" ? 1 : 0) +
    (minPrice.trim() !== "" || maxPrice.trim() !== "" ? 1 : 0) +
    (minDiscount > 0 ? 1 : 0) +
    (onlyVerified ? 1 : 0) +
    (onlyBestSellers ? 1 : 0);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (category !== "all") sp.set("category", category);
      if (brand !== "all") sp.set("brand", brand);
      if (store !== "all") sp.set("store", store);
      if (minPrice.trim()) sp.set("minPrice", minPrice.trim());
      if (maxPrice.trim()) sp.set("maxPrice", maxPrice.trim());
      if (minDiscount > 0) sp.set("minDiscount", String(minDiscount));
      if (q.trim()) sp.set("q", q.trim());
      if (onlyVerified) sp.set("onlyVerified", "true");
      if (onlyBestSellers) sp.set("onlyBestSellers", "true");
      sp.set("sort", sort);
      sp.set("limit", "90");

      const res = await fetch(`/api/products?${sp.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as ProductsResponse;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [
    category,
    brand,
    store,
    minPrice,
    maxPrice,
    minDiscount,
    q,
    onlyVerified,
    onlyBestSellers,
    sort,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchProducts();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  async function handleSync() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limitPerCategory: 50 }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSyncMessage(`Error: ${json.error || res.statusText}`);
      } else {
        setSyncMessage(
          `Sincronizados ${json.totalUpserted} productos • ${json.veracity?.verifiedDeals ?? 0} ofertas verificadas`
        );
        await fetchProducts();
      }
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSyncing(false);
    }
  }

  function resetFilters() {
    setCategory("all");
    setBrand("all");
    setStore("all");
    setMinPrice("");
    setMaxPrice("");
    setMinDiscount(0);
    setQ("");
    setOnlyVerified(false);
    setOnlyBestSellers(false);
    setSort("discount_desc");
  }

  const filterPanelProps: FilterPanelsProps = {
    onlyVerified,
    setOnlyVerified,
    onlyBestSellers,
    setOnlyBestSellers,
    minDiscount,
    setMinDiscount,
    minPrice,
    setMinPrice,
    maxPrice,
    setMaxPrice,
    store,
    setStore,
    brand,
    setBrand,
    brands: data.brands,
    countsByStore: data.stats.countsByStore,
    onReset: resetFilters,
  };

  return (
    <div className="min-h-screen bg-[#ededed] text-[#333333]">
      {/* Charcoal Graphite + Orange Accent Header */}
      <header className="sticky top-0 z-30 shadow-xs">
        <div className="border-b-2 border-[#F97316] bg-[#18181B]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:flex-wrap sm:gap-3 sm:px-6 sm:py-3">
            {/* Logo */}
            <div className="order-1 flex shrink-0 items-center gap-2.5">
              <AnimatedFlameLogo />
              <div className="hidden sm:block">
                <h1 className="text-base font-semibold leading-tight text-white">
                  BuscaOfertas Tech
                </h1>
                <p className="text-[11px] font-medium text-[#A1A1AA]">
                  Comparador de descuentos reales AR
                </p>
              </div>
            </div>

            {/* Central Search Bar (Pill on mobile, rounded-lg on desktop) */}
            <div className="relative order-2 min-w-0 flex-1 rounded-full bg-white shadow-xs transition focus-within:ring-2 focus-within:ring-orange-500/40 sm:order-3 sm:w-full sm:flex-none sm:rounded-lg md:order-2 md:max-w-xl md:flex-1">
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar celulares, notebooks, TVs..."
                className="w-full rounded-full bg-transparent py-2 pl-4 pr-9 text-sm text-gray-800 placeholder-[#71717A] focus:outline-none sm:rounded-lg sm:py-2.5 sm:pr-10"
              />
              {q ? (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-2 rounded-full p-0.5 text-[#52525B] hover:text-gray-800 sm:top-2.5"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#52525B] sm:top-3" />
              )}
            </div>

            {/* Sync & Stats */}
            <div className="order-3 flex shrink-0 items-center gap-2.5 sm:order-2 md:order-3">
              <div className="hidden rounded-md border border-white/10 bg-white/[0.08] px-3 py-1.5 text-xs xl:flex xl:items-center xl:gap-2">
                <span className="text-[#E4E4E7]">
                  <strong className="font-semibold text-white">{data.stats.totalListings}</strong> productos
                </span>
                <span className="text-white/20">|</span>
                <span className="font-medium text-[#34D399]">
                  <strong className="font-semibold">{data.stats.verifiedDeals}</strong> verificadas
                </span>
              </div>

              <button
                onClick={handleSync}
                disabled={syncing}
                aria-label={syncing ? "Sincronizando" : "Sincronizar ofertas"}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] p-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-60 sm:rounded-lg sm:px-3.5 sm:py-2"
              >
                <RefreshCw className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${syncing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">
                  {syncing ? "Sincronizando..." : "Sincronizar"}
                </span>
              </button>
            </div>
          </div>

          {/* Desktop/Tablet Category Strip */}
          <div className="hidden border-t border-white/10 bg-[#18181B] sm:block">
            <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
              {[
                { id: "all", label: "Todas las categorías" },
                ...CATEGORIES,
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setCategory(cat.id);
                    setBrand("all");
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1 text-xs transition ${
                    category === cat.id
                      ? "bg-[#F97316] font-semibold text-white hover:bg-[#EA580C]"
                      : "font-medium text-[#D4D4D8] hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile MeLi-Style Quick Filter Bar */}
        <div className="border-t border-black/10 bg-white sm:hidden">
          {/* Row 1: Inline Dropdowns + Filtros (N) */}
          <div className="flex items-center justify-between border-b border-gray-100 px-3 py-1.5 text-xs">
            <div className="no-scrollbar flex min-w-0 flex-1 items-center divide-x divide-gray-200 overflow-x-auto pr-2">
              <select
                aria-label="Categoría"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setBrand("all");
                }}
                className={`shrink-0 bg-transparent py-1 pr-2 text-xs font-medium focus:outline-none ${
                  category !== "all" ? "text-[#3483fa]" : "text-gray-800"
                }`}
              >
                <option value="all">Categorías</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Marca"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className={`shrink-0 bg-transparent px-2 py-1 text-xs font-medium focus:outline-none ${
                  brand !== "all" ? "text-[#3483fa]" : "text-gray-800"
                }`}
              >
                <option value="all">Marca</option>
                {data.brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <select
                aria-label="Ordenar por"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="shrink-0 bg-transparent pl-2 pr-1 py-1 text-xs font-medium text-gray-800 focus:outline-none"
              >
                <option value="discount_desc">Mayor % OFF</option>
                <option value="veracity_desc">Verificadas</option>
                <option value="price_asc">Menor precio</option>
                <option value="price_desc">Mayor precio</option>
                <option value="bestseller">Más vendidos</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="flex shrink-0 items-center gap-1 border-l border-gray-200 pl-2.5 py-1 text-xs font-semibold text-[#3483fa]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>
                Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ""}
              </span>
            </button>
          </div>

          {/* Row 2: Horizontal Scrollable Filter Pills */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 py-2">
            <button
              type="button"
              onClick={() => setOnlyVerified((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                onlyVerified
                  ? "border-[#00a650] bg-emerald-50 text-[#00a650]"
                  : "border-gray-300 bg-white text-gray-700"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#00a650]" />
              Verificadas
            </button>

            <button
              type="button"
              onClick={() => setOnlyBestSellers((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                onlyBestSellers
                  ? "border-[#ff7733] bg-orange-50 text-[#e05b1b]"
                  : "border-gray-300 bg-white text-gray-700"
              }`}
            >
              <Award className="h-3.5 w-3.5 text-[#ff7733]" />
              Más vendidos
            </button>

            {[20, 30].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setMinDiscount((prev) => (prev === pct ? 0 : pct))}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  minDiscount === pct
                    ? "border-[#3483fa] bg-blue-50 text-[#3483fa]"
                    : "border-gray-300 bg-white text-gray-700"
                }`}
              >
                ≥ {pct}% OFF
              </button>
            ))}

            {STORES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStore((prev) => (prev === s.id ? "all" : s.id))}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  store === s.id
                    ? "border-[#3483fa] bg-blue-50 text-[#3483fa]"
                    : "border-gray-300 bg-white text-gray-700"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-2 py-3 sm:px-6 sm:py-6">
        {/* Notices */}
        {(syncMessage || data.stats.lastSyncWarnings.length > 0) && (
          <div className="mb-3 rounded-lg border border-black/10 bg-white p-3 text-xs text-gray-700 shadow-xs sm:mb-4">
            {syncMessage && (
              <div className="font-semibold text-[#00a650]">{syncMessage}</div>
            )}
            {data.stats.lastSyncWarnings.map((w, idx) => (
              <div key={idx} className="mt-1 flex items-start gap-1.5 text-amber-700">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
          {/* Left Sidebar Filters (Desktop only; mobile/tablet use drawer) */}
          <aside className="hidden space-y-4 lg:block">
            <FilterPanels {...filterPanelProps} />
          </aside>

          {/* Main Product Grid Area */}
          <div>
            {/* Results Top Bar */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1 sm:mb-4 sm:gap-3 sm:px-0">
              <div className="text-xs text-gray-600 sm:text-sm">
                <strong className="text-gray-900">{data.items.length}</strong> resultados
                {loading && <span className="ml-2 text-xs text-gray-400">Actualizando...</span>}
              </div>

              <div className="flex items-center gap-2 text-xs">
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="font-medium text-[#3483fa] hover:underline sm:hidden"
                  >
                    Limpiar ({activeFiltersCount})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="hidden items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#3483fa] shadow-xs sm:inline-flex lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ""}
                </button>

                <div className="hidden items-center gap-2 sm:flex">
                  <span className="font-semibold text-gray-700">Ordenar por</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    className="rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-800 shadow-xs focus:border-[#3483fa] focus:outline-none"
                  >
                    <option value="discount_desc">Mayor descuento %</option>
                    <option value="veracity_desc">Verificadas primero</option>
                    <option value="price_asc">Menor precio</option>
                    <option value="price_desc">Mayor precio</option>
                    <option value="bestseller">Más vendidos (MeLi)</option>
                  </select>
                </div>
              </div>
            </div>

            {data.items.length === 0 ? (
              <div className="rounded-lg border border-black/10 bg-white p-8 text-center shadow-xs sm:p-12">
                <p className="text-base font-semibold text-gray-900">
                  No encontramos productos con esos filtros
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Probá bajar el porcentaje de descuento mínimo o limpiar los filtros.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-3">
                {data.items.map((item) => (
                  <ProductCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Mobile/Tablet Filters Bottom Sheet Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filtros"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#ededed] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#3483fa]" />
                <h2 className="text-sm font-bold text-gray-900">
                  Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ""}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-[#3483fa]"
                  >
                    Limpiar todo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Cerrar filtros"
                  className="rounded-full p-1 text-gray-500 hover:bg-gray-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-3 overflow-y-auto p-4">
              <div className="rounded-lg border border-black/10 bg-white p-4 shadow-xs">
                <h3 className="mb-2 text-sm font-semibold text-gray-900">Categoría</h3>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setBrand("all");
                  }}
                  className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800 focus:border-[#3483fa] focus:outline-none"
                >
                  <option value="all">Todas las categorías</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <FilterPanels {...filterPanelProps} />
            </div>

            <div className="border-t border-gray-200 bg-white px-4 py-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full rounded-lg bg-[#3483fa] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#2968c8]"
              >
                Ver {data.items.length} resultados
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
