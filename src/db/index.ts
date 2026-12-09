import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";
import { SCHEMA_SQL } from "./schema";

export type DbExecutor = Pick<Client, "execute">;

let clientPromise: Promise<Client> | null = null;

export function getDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
  }
  return path.resolve(process.cwd(), "data", "buscaofertas.db");
}

async function initClient(): Promise<Client> {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  let client: Client;
  if (tursoUrl) {
    client = createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
  } else {
    const dbPath = getDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    client = createClient({
      url: pathToFileURL(dbPath).href,
    });
    await client.execute("PRAGMA journal_mode = WAL;");
  }

  await client.execute("PRAGMA foreign_keys = ON;");
  await client.executeMultiple(SCHEMA_SQL);

  return client;
}

/**
 * Returns the singleton libSQL/Turso client with schema initialized.
 */
export function getDb(): Promise<Client> {
  if (!clientPromise) {
    clientPromise = initClient().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}
