import { defineConfig } from "drizzle-kit";
import { databaseAuthToken, databaseUrl } from "./lib/db/config";

// The "turso" dialect uses @libsql/client, which handles both local files (file:local.db) and remote Turso URLs.
export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: {
    url: databaseUrl,
    authToken: databaseAuthToken,
  },
});
