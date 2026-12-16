import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { databaseAuthToken, databaseLabel, databaseUrl } from "../lib/db/config";

async function main() {
  const client = createClient({ url: databaseUrl, authToken: databaseAuthToken });
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log(`✓ Migrations applied to ${databaseLabel}`);
  client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
