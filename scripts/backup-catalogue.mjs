/**
 * Read-only backup of the catalogue: products, categories, reviews, settings
 * and blog posts (if that table exists yet). Only SELECTs — it never writes
 * to the database it reads from.
 *
 *   node scripts/backup-catalogue.mjs            → backups/catalogue-<stamp>.json
 *
 * Reads DIRECT_URL (falls back to DATABASE_URL) from .env.local.
 */
import { config } from "dotenv";
import pg from "pg";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const url = (process.env.DIRECT_URL || process.env.DATABASE_URL || "").trim();
if (!url) {
  console.error("No DIRECT_URL / DATABASE_URL set.");
  process.exit(1);
}

// Keep `timestamp without time zone` values exactly as stored. pg's default
// parses them as *local* time, which shifts every date by the machine's UTC
// offset (5h30m in India) and would make a restore move all the dates.
pg.types.setTypeParser(1114, (s) => s);

const client = new pg.Client({ connectionString: url, ssl: url.includes("supabase") ? { rejectUnauthorized: false } : undefined });
await client.connect();

const TABLES = ["products", "categories", "reviews", "settings", "blog_posts"];
const out = { takenAt: new Date().toISOString(), tables: {} };

try {
  await client.query("BEGIN READ ONLY");
  for (const t of TABLES) {
    const exists = await client.query("SELECT to_regclass($1) AS r", [`public.${t}`]);
    if (!exists.rows[0].r) continue;
    const { rows } = await client.query(`SELECT * FROM "${t}" ORDER BY 1`);
    out.tables[t] = rows;
  }
  await client.query("COMMIT");
} finally {
  await client.end();
}

const dir = path.join(process.cwd(), "backups");
await mkdir(dir, { recursive: true });
const stamp = out.takenAt.replace(/[:.]/g, "-");
const file = path.join(dir, `catalogue-${stamp}.json`);
await writeFile(file, JSON.stringify(out, null, 2));

console.log(`Backup written: ${file}`);
for (const [t, rows] of Object.entries(out.tables)) console.log(`  ${t}: ${rows.length} rows`);
