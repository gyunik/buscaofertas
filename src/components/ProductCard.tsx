"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ExternalLink,
  GitCompareArrows,
  HelpCircle,
  Tag,
} from "lucide-react";
import { CATEGORY_MAP, STORE_MAP } from "@/lib/constants";
import type { ProductListingDTO } from "@/lib/queries";

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

const STORE_BADGE_STYLES: Record<string, string> = {
  mercadolibre: "bg-[#fff159] text-[#2d3277] border-yellow-400",
  fravega: "bg-purple-100 text-purple-800 border-purple-200",
  oncity: "bg-cyan-100 text-cyan-800 border-cyan-200",
  cetrogar: "bg-rose-100 text-rose-800 border-rose-200",
  samsung: "bg-blue-100 text-blue-800 border-blue-200",
  motorola: "bg-indigo-100 text-indigo-800 border-indigo-200",
};

export function ProductCard({ item }: { item: ProductListingDTO }) {
  const storeMeta = STORE_MAP[item.store];
  const categoryMeta = CATEGORY_MAP[item.category];
  const refStoreMeta = item.referenceStore ? STORE_MAP[item.referenceStore] : null;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-md border border-black/10 bg-white shadow-xs transition hover:shadow-md sm:rounded-lg">
      <div>
        {/* Image Area */}
        <div className="relative flex h-40 w-full items-center justify-center border-b border-gray-100 bg-white p-2.5 sm:h-64 sm:p-5">
          {/* Top-left Store Badge */}
          <span
            className={`absolute left-1.5 top-1.5 z-10 inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold sm:left-3 sm:top-3 sm:rounded-md sm:px-2 sm:text-[11px] ${
              STORE_BADGE_STYLES[item.store] ?? "bg-gray-100 text-gray-700 border-gray-200"
            }`}
          >
            {storeMeta?.label ?? item.store}
          </span>

          {/* Best Seller Badge (bottom-left on mobile like MeLi, top-right on desktop) */}
          {item.isBestSeller && (
            <span className="absolute bottom-1.5 left-1.5 z-10 inline-flex items-center gap-1 rounded bg-[#ff7733] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white shadow-xs sm:bottom-auto sm:left-auto sm:right-3 sm:top-3 sm:rounded-md sm:px-2 sm:text-[11px]">
              <Award className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              {item.bestSellerRank ? `TOP #${item.bestSellerRank}` : "MÁS VENDIDO"}
            </span>
          )}

          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt={item.title}
              className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <Tag className="h-10 w-10 text-gray-300 sm:h-12 sm:w-12" />
          )}
        </div>

        {/* Content */}
        <div className="p-2.5 pb-1.5 sm:p-4 sm:pb-3">
          {/* Brand & Category */}
          <div className="mb-0.5 flex flex-wrap items-center gap-1 text-[10px] text-gray-500 sm:mb-1 sm:gap-1.5 sm:text-[11px]">
            <span className="font-semibold uppercase tracking-wide text-gray-600">
              {item.brand}
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="hidden sm:inline">{categoryMeta?.label ?? item.category}</span>
            {item.ean && (
              <>
                <span className="hidden sm:inline">•</span>
                <span className="hidden font-mono text-[10px] text-gray-400 sm:inline">
                  EAN {item.ean}
                </span>
              </>
            )}
          </div>

          {/* Title */}
          <h3 className="mb-1.5 line-clamp-2 min-h-[2rem] text-xs font-normal leading-snug text-gray-800 sm:mb-3 sm:min-h-[2.6rem] sm:text-[15px]">
            {item.title}
          </h3>

          {/* Pricing Block (Mercado Libre style) */}
          <div className="mb-1 sm:mb-2">
            {item.discountPct > 0 && item.originalPrice > item.price && (
              <div className="text-[11px] text-gray-400 line-through sm:text-xs">
                {formatArs(item.originalPrice)}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5 sm:items-baseline sm:gap-2">
              <span className="text-lg font-normal tracking-tight text-gray-900 sm:text-2xl">
                {formatArs(item.price)}
              </span>
              {item.discountPct > 0 && (
                <span className="rounded bg-[#00a650] px-1 py-0.5 text-[10px] font-bold leading-none text-white sm:bg-transparent sm:p-0 sm:text-sm sm:font-semibold sm:text-[#00a650]">
                  {item.discountPct}% OFF
                </span>
              )}
            </div>
            {item.installmentsText && (
              <div className="mt-0.5 line-clamp-2 text-[11px] font-medium leading-tight text-[#00a650] sm:mt-1 sm:text-[13px]">
                {item.installmentsText}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Veracity & CTA Footer */}
      <div className="space-y-1.5 px-2.5 pb-2.5 sm:space-y-2.5 sm:px-4 sm:pb-4">
        {/* Mobile Compact Veracity Tag (MeLi shipping/promo pill style) */}
        <div className="sm:hidden">
          {item.veracityStatus === "verified_deal" && refStoreMeta && item.referencePrice ? (
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#00a650]">
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span className="truncate">
                -{item.veracityDiffPct}% vs {refStoreMeta.label}
              </span>
            </span>
          ) : item.veracityStatus === "market_price" && refStoreMeta && item.referencePrice ? (
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {(item.veracityDiffPct ?? 0) <= -5
                  ? `Más caro vs ${refStoreMeta.label}`
                  : `Similar en ${refStoreMeta.label}`}
              </span>
            </span>
          ) : item.veracityStatus === "shared_promo" && refStoreMeta && item.referencePrice ? (
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
              <GitCompareArrows className="h-3 w-3 shrink-0" />
              <span className="truncate">Igual en {refStoreMeta.label}</span>
            </span>
          ) : item.referenceUrl && refStoreMeta && item.referencePrice ? (
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
              <GitCompareArrows className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {refStoreMeta.label}: {formatArs(item.referencePrice)}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] text-gray-400">
              <HelpCircle className="h-3 w-3 shrink-0" />
              Sin par directo aún
            </span>
          )}
        </div>

        {/* Desktop Full Veracity Box */}
        <div className="hidden sm:block">
          {item.veracityStatus === "verified_deal" && refStoreMeta && item.referencePrice ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#00a650]" />
                <span>
                  Oferta verificada ({item.veracityDiffPct}% menos que {refStoreMeta.label})
                </span>
              </div>
              {item.referenceUrl && (
                <a
                  href={item.referenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 underline hover:text-emerald-950"
                >
                  Comparar en {refStoreMeta.label}: {formatArs(item.referencePrice)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ) : item.veracityStatus === "market_price" && refStoreMeta && item.referencePrice ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  {(item.veracityDiffPct ?? 0) <= -5
                    ? `Más caro que en ${refStoreMeta.label} (${formatArs(item.referencePrice)})`
                    : `Precio similar en ${refStoreMeta.label} (${formatArs(item.referencePrice)})`}
                </span>
              </div>
              {item.referenceUrl && (
                <a
                  href={item.referenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 underline hover:text-amber-950"
                >
                  Ver en {refStoreMeta.label}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ) : item.veracityStatus === "shared_promo" && refStoreMeta && item.referencePrice ? (
            <div className="rounded-md border border-gray-200 bg-gray-50 p-2.5 text-xs text-gray-700">
              <div className="flex items-center gap-1.5 font-medium">
                <GitCompareArrows className="h-3.5 w-3.5 shrink-0 text-gray-500" />
                <span>Mismo precio en {refStoreMeta.label}</span>
              </div>
              {item.referenceUrl && (
                <a
                  href={item.referenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] text-gray-600 underline hover:text-gray-900"
                >
                  Ver en {refStoreMeta.label}: {formatArs(item.referencePrice)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ) : item.referenceUrl && refStoreMeta && item.referencePrice ? (
            <div className="rounded-md border border-gray-200 bg-gray-50 p-2.5 text-xs text-gray-700">
              <a
                href={item.referenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-gray-950"
              >
                <GitCompareArrows className="h-3.5 w-3.5 text-gray-500" />
                <span>
                  En {refStoreMeta.label}: {formatArs(item.referencePrice)}
                </span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Sin par directo en otras tiendas aún</span>
            </div>
          )}
        </div>

        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#3483fa] px-2 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#2968c8] sm:gap-2 sm:px-3 sm:py-2.5 sm:text-xs"
        >
          Ver en {storeMeta?.label ?? item.store}
          <ExternalLink className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        </a>
      </div>
    </article>
  );
}
