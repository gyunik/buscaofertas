import fs from "node:fs";
import path from "node:path";
import { runSync } from "@/lib/sync";
import type { CategoryId, StoreId } from "@/lib/constants";

function loadEnvLocal(): void {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

function parseArgs(): {
  stores?: StoreId[];
  categories?: CategoryId[];
  limitPerCategory?: number;
} {
  const args = process.argv.slice(2);
  let stores: StoreId[] | undefined;
  let categories: CategoryId[] | undefined;
  let limitPerCategory: number | undefined;

  for (const arg of args) {
    if (arg.startsWith("--stores=")) {
      stores = arg.replace("--stores=", "").split(",") as StoreId[];
    } else if (arg.startsWith("--categories=")) {
      categories = arg.replace("--categories=", "").split(",") as CategoryId[];
    } else if (arg.startsWith("--limit=")) {
      const n = Number(arg.replace("--limit=", ""));
      if (!Number.isNaN(n) && n > 0) limitPerCategory = n;
    }
  }
  return { stores, categories, limitPerCategory };
}

async function main() {
  console.log("Iniciando sincronización de BuscaOfertas...");
  const opts = parseArgs();
  const summary = await runSync(opts);
  console.log("Sincronización finalizada:", JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error("Error en sincronización:", err);
  process.exit(1);
});
