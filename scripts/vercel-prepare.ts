/*
 * Runs before `next build` on Vercel (vercel.json → buildCommand → npm run vercel-build).
 *
 * Public pages prerender with store data baked in (Cache Components), and every dynamic route must prerender at
 * least one page, so the build needs a database that is reachable, migrated and already holds the catalogue:
 *
 *   1. On Vercel, stop early, with the exact fix, when there is no hosted database or no AUTH_SECRET. A SQLite
 *      file would start empty on every build and every function, and orders would vanish.
 *   2. Apply pending migrations. Production deploys always do; preview deploys only bootstrap a brand-new
 *      database, so a branch can never change the schema the live site runs on.
 *   3. If the database is empty (the first deploy), seed the catalogue and content without demo data.
 *      Seeding wipes tables first, so it only runs when every store table is empty.
 *
 * Locally, `npm run vercel-build` does the same against DATABASE_URL (local.db by default).
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { databaseAuthToken, databaseLabel, databaseUrl, isFileDatabase } from "../lib/db/config";

const PUBLISHED_ADMIN_PASSWORD = "ChangeMe-Peps-2026!"; // the README's default; never on a live site
const MIGRATIONS_TABLE = "__drizzle_migrations";

const onVercel = !!process.env.VERCEL;
const target = onVercel ? (process.env.VERCEL_ENV ?? "preview") : "local";
const canMigrate = target === "production" || target === "local";

const log = (msg = "") => console.log(msg ? `[db] ${msg}` : "");

function fail(problems: string[]): never {
  console.error("\n[db] This deploy can't build yet:\n");
  for (const p of problems) console.error(`  ✗ ${p}\n`);
  console.error(
    [
      "  Fix it in Vercel → your project → Settings → Environment Variables (Production and Preview),",
      "  then redeploy. The README's \"Deploying\" section walks through it.\n",
    ].join("\n"),
  );
  process.exit(1);
}

async function main() {
  log(`Target: ${target}. Database: ${databaseLabel}`);

  // 1. Configuration
  if (onVercel) {
    const problems: string[] = [];
    if (isFileDatabase) {
      problems.push(
        [
          "No hosted database. DATABASE_URL is not set, so the build fell back to an empty SQLite file,",
          "    and Vercel throws that file away. Create a Turso database (Vercel → Storage → Turso, which sets",
          "    TURSO_DATABASE_URL + TURSO_AUTH_TOKEN for you, or turso.tech and then set DATABASE_URL +",
          "    DATABASE_AUTH_TOKEN yourself).",
        ].join("\n"),
      );
    }
    if (!process.env.AUTH_SECRET) {
      problems.push("AUTH_SECRET is not set. Without it nobody can sign in. Generate one: openssl rand -base64 32");
    }
    if (problems.length) fail(problems);
  }

  const client = createClient({ url: databaseUrl, authToken: databaseAuthToken });

  try {
    await client.execute("select 1");
  } catch (err) {
    fail([
      `Can't reach the database at ${databaseLabel}: ${(err as Error).message}\n` +
        "    Check the database URL and that the auth token belongs to that database and hasn't expired.",
    ]);
  }

  const appTables = async () =>
    (
      await client.execute(
        `select name from sqlite_master where type = 'table'
           and name not like 'sqlite\\_%' escape '\\' and name not like 'libsql\\_%' escape '\\'
           and name not like '\\_%' escape '\\'`,
      )
    ).rows.map((r) => String(r.name));

  // 2. Migrations
  const fresh = (await appTables()).length === 0;
  if (canMigrate || fresh) {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    log(fresh ? "New database: created the tables." : "Migrations are up to date.");
  } else {
    const journal = JSON.parse(readFileSync("./drizzle/meta/_journal.json", "utf8")) as {
      entries: { tag: string; when: number }[];
    };
    const last = await client.execute(`select max(created_at) as at from "${MIGRATIONS_TABLE}"`).catch(() => null);
    const appliedUpTo = Number(last?.rows[0]?.at ?? 0);
    const pending = journal.entries.filter((e) => e.when > appliedUpTo).map((e) => e.tag);
    if (pending.length) {
      log(`This branch has migrations the live database doesn't have yet: ${pending.join(", ")}.`);
      log("They are applied when it deploys to production. Until then this preview may fail to build.");
    } else {
      log("Schema matches this branch.");
    }
  }

  // 3. First deploy: seed the catalogue
  const storeTables = (await appTables()).filter((t) => t !== "settings");
  const filled: string[] = [];
  for (const t of storeTables) {
    const r = await client.execute(`select exists(select 1 from "${t}") as has`);
    if (Number(r.rows[0]?.has)) filled.push(t);
  }
  client.close();

  if (filled.length) {
    log(`Database already has store data (${filled.slice(0, 4).join(", ")}${filled.length > 4 ? ", …" : ""}). Not seeding.`);
    return;
  }

  if (onVercel) {
    const pw = process.env.ADMIN_PASSWORD ?? "";
    if (!pw || pw === PUBLISHED_ADMIN_PASSWORD || pw.length < 10) {
      fail([
        [
          "The database is empty, so this first deploy will add the catalogue and your admin account.",
          "    Set ADMIN_EMAIL (your login) and ADMIN_PASSWORD (10+ characters, not the README's example) first.",
        ].join("\n"),
      ]);
    }
  }

  log("Database is empty: seeding the catalogue, Peptide Library and Journal (no demo data)…");
  const seed = spawnSync("npm", ["run", "db:seed", "--", "--no-demo"], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (seed.status !== 0) {
    console.error("[db] Seeding failed (see above).");
    process.exit(seed.status ?? 1);
  }
}

main().catch((err) => {
  console.error("[db] Database preparation failed:", err);
  process.exit(1);
});
