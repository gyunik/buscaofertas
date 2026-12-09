"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Info,
  RefreshCw,
  Search,
} from "lucide-react";
import { CATEGORIES, STORES } from "@/lib/constants";
import type { ProductsResponse } from "@/lib/queries";
import { ProductCard } from "./ProductCard";
import { AnimatedFlameLogo } from "./AnimatedFlameLogo";

const DISCOUNT_PRESETS = [0, 10, 20, 30, 40];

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

  return (
    <div className="min-h-screen bg-[#ededed] text-[#333333]">
      {/* Classic Yellow/Light Header */}
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#ffe600] shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <AnimatedFlameLogo />
            <div>
              <h1 className="text-base font-bold leading-tight text-[#2d3277]">
                BuscaOfertas Tech
              </h1>
              <p className="text-[11px] font-medium text-[#2d3277]/80">
                Comparador de descuentos reales AR
              </p>
            </div>
          </div>

          {/* Central Search Bar */}
          <div className="relative order-3 w-full md:order-2 md:max-w-xl md:flex-1">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar celulares, notebooks, Smart TVs, marcas o EAN..."
              className="w-full rounded-sm bg-white py-2.5 pl-4 pr-10 text-sm text-gray-800 shadow-xs placeholder-gray-400 focus:outline-none"
            />
            <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-gray-400" />
          </div>

          {/* Sync & Stats */}
          <div className="order-2 flex items-center gap-2.5 md:order-3">
            <div className="hidden rounded-md bg-white/70 px-2.5 py-1.5 text-xs text-gray-700 xl:flex xl:items-center xl:gap-2">
              <span>
                <strong>{data.stats.totalListings}</strong> productos
              </span>
              <span className="text-gray-400">|</span>
              <span className="text-[#00a650]">
                <strong>{data.stats.verifiedDeals}</strong> verificadas
              </span>
            </div>

            <button
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#3483fa] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#2968c8] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Sincronizando..." : "Sincronizar"}
            </button>
          </div>
        </div>

        {/* Category Strip */}
        <div className="border-t border-black/5 bg-[#fff159]">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            <button
              onClick={() => {
                setCategory("all");
                setBrand("all");
              }}
              className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-medium transition ${
                category === "all"
                  ? "bg-[#2d3277] text-white"
                  : "text-gray-800 hover:bg-black/5"
              }`}
            >
              Todas las categorías
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setCategory(cat.id);
                  setBrand("all");
                }}
                className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  category === cat.id
                    ? "bg-[#2d3277] text-white"
                    : "text-gray-800 hover:bg-black/5"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Notices */}
        {(syncMessage || data.stats.lastSyncWarnings.length > 0) && (
          <div className="mb-4 rounded-lg border border-black/10 bg-white p-3 text-xs text-gray-700 shadow-xs">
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
          {/* Left Sidebar Filters (Mercado Libre style) */}
          <aside className="space-y-4">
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
                        ({data.stats.countsByStore[s.id] ?? 0})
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
                {data.brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <button
                onClick={resetFilters}
                className="mt-3 w-full text-center text-xs font-medium text-[#3483fa] hover:underline"
              >
                Limpiar todos los filtros
              </button>
            </div>
          </aside>

          {/* Main Product Grid Area */}
          <div>
            {/* Results Top Bar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-gray-600">
                <strong className="text-gray-900">{data.items.length}</strong> resultados
                {loading && <span className="ml-2 text-xs text-gray-400">Actualizando...</span>}
              </div>

              <div className="flex items-center gap-2 text-xs">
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

            {data.items.length === 0 ? (
              <div className="rounded-lg border border-black/10 bg-white p-12 text-center shadow-xs">
                <p className="text-base font-semibold text-gray-900">
                  No encontramos productos con esos filtros
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Probá bajar el porcentaje de descuento mínimo o limpiar los filtros.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((item) => (
                  <ProductCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
