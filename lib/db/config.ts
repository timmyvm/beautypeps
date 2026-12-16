/*
 * Where the database lives. Shared by the app, the scripts and drizzle-kit.
 *
 * Local dev: a SQLite file (DATABASE_URL=file:local.db, the default).
 * Production: Turso / libSQL. Either set DATABASE_URL + DATABASE_AUTH_TOKEN yourself, or connect Turso from the
 * Vercel Marketplace, which sets TURSO_DATABASE_URL + TURSO_AUTH_TOKEN on the project.
 */
export const databaseUrl = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "file:local.db";

export const databaseAuthToken = process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || undefined;

export const isFileDatabase = databaseUrl.startsWith("file:");

/** The URL with any credentials hidden, for logs. */
export const databaseLabel = isFileDatabase ? databaseUrl : databaseUrl.replace(/\/\/[^/]*@/, "//***@");
