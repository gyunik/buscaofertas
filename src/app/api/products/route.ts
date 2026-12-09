import { NextRequest, NextResponse } from "next/server";
import { queryProducts } from "@/lib/queries";

export const dynamic = "force-dynamic";

function parseOptionalNumber(val: string | null): number | undefined {
  if (!val) return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const data = await queryProducts({
      category: sp.get("category") ?? "all",
      brand: sp.get("brand") ?? "all",
      store: sp.get("store") ?? "all",
      minPrice: parseOptionalNumber(sp.get("minPrice")),
      maxPrice: parseOptionalNumber(sp.get("maxPrice")),
      minDiscount: parseOptionalNumber(sp.get("minDiscount")),
      q: sp.get("q") ?? undefined,
      onlyVerified: sp.get("onlyVerified") === "true",
      onlyBestSellers: sp.get("onlyBestSellers") === "true",
      sort: sp.get("sort") ?? "discount_desc",
      limit: parseOptionalNumber(sp.get("limit")) ?? 60,
    });
    return NextResponse.json(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
