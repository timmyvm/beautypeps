import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { databaseAuthToken, databaseUrl, isFileDatabase } from "./config";
import * as schema from "./schema";

/*
 * Local dev: a SQLite file (DATABASE_URL=file:local.db).
 * Production: Turso / libSQL (see ./config for the env var names).
 */
const globalForDb = globalThis as unknown as { libsqlClient?: Client };

function makeClient() {
  const c = createClient({ url: databaseUrl, authToken: databaseAuthToken });
  if (isFileDatabase) {
    // Local SQLite: WAL lets readers and a writer coexist; busy_timeout waits instead of throwing SQLITE_BUSY.
    void c.execute("PRAGMA journal_mode = WAL").catch(() => {});
    void c.execute("PRAGMA busy_timeout = 5000").catch(() => {});
  }
  return c;
}

const client = globalForDb.libsqlClient ?? makeClient();

if (process.env.NODE_ENV !== "production") globalForDb.libsqlClient = client;

export const db = drizzle(client, { schema });
export { schema };
