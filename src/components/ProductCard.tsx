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
    <article className="group flex flex-col justify-between overflow-hidden rounded-lg border border-black/10 bg-white shadow-xs transition hover:shadow-md">
      <div>
        {/* Large Image Area */}
        <div className="relative flex h-64 w-full items-center justify-center border-b border-gray-100 bg-white p-5">
          {/* Top-left Store Badge */}
          <span
            className={`absolute left-3 top-3 z-10 inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
              STORE_BADGE_STYLES[item.store] ?? "bg-gray-100 text-gray-700 border-gray-200"
            }`}
          >
            {storeMeta?.label ?? item.store}
          </span>

          {/* Top-right Best Seller Badge */}
          {item.isBestSeller && (
            <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-md bg-[#ff7733] px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
              <Award className="h-3 w-3" />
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
            <Tag className="h-12 w-12 text-gray-300" />
          )}
        </div>

        {/* Content */}
        <div className="p-4 pb-3">
          {/* Brand & Category */}
          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
            <span className="font-semibold uppercase tracking-wide text-gray-600">
              {item.brand}
            </span>
            <span>•</span>
            <span>{categoryMeta?.label ?? item.category}</span>
            {item.ean && (
              <>
                <span>•</span>
                <span className="font-mono text-[10px] text-gray-400">
                  EAN {item.ean}
                </span>
              </>
            )}
          </div>

          {/* Title */}
          <h3 className="mb-3 line-clamp-2 min-h-[2.6rem] text-[15px] font-normal leading-snug text-gray-800">
            {item.title}
          </h3>

          {/* Pricing Block (Mercado Libre style) */}
          <div className="mb-2">
            {item.discountPct > 0 && item.originalPrice > item.price && (
              <div className="text-xs text-gray-400 line-through">
                {formatArs(item.originalPrice)}
              </div>
            )}
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-normal tracking-tight text-gray-900">
                {formatArs(item.price)}
              </span>
              {item.discountPct > 0 && (
                <span className="text-sm font-semibold text-[#00a650]">
                  {item.discountPct}% OFF
                </span>
              )}
            </div>
            {item.installmentsText && (
              <div className="mt-1 text-[13px] font-medium text-[#00a650]">
                {item.installmentsText}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Veracity & CTA Footer */}
      <div className="space-y-2.5 px-4 pb-4">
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

        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-md bg-[#3483fa] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2968c8]"
        >
          Ver en {storeMeta?.label ?? item.store}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
}
