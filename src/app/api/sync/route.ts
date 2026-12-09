import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { runSync, type SyncOptions } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  const res = await db.execute("SELECT * FROM sync_runs ORDER BY id DESC LIMIT 1");
  return NextResponse.json({ lastRun: res.rows[0] ?? null });
}

export async function POST(request: NextRequest) {
  try {
    let options: SyncOptions = {};
    try {
      const body = (await request.json()) as SyncOptions;
      if (body && typeof body === "object") options = body;
    } catch {
      // empty body uses default options
    }

    const summary = await runSync(options);
    return NextResponse.json(summary);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
