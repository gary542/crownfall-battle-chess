import fs from "node:fs";
import path from "node:path";
import pg from "pg";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const rawConn =
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.POSTGRES_URL ||
  process.env.DATABASE_URL;

if (!rawConn) {
  console.error("Missing POSTGRES_URL_NON_POOLING / POSTGRES_URL in environment or .env.local");
  process.exit(1);
}

// Strip sslmode from URL if needed and pass explicit rejectUnauthorized: false for Supabase pooler/direct TLS
const connUrl = new URL(rawConn);
connUrl.searchParams.delete("sslmode");

const sqlPath = path.join(process.cwd(), "supabase", "migrations", "0001_init.sql");
const sql = fs.readFileSync(sqlPath, "utf8");

const client = new pg.Client({
  connectionString: connUrl.toString(),
  ssl: { rejectUnauthorized: false },
});

await client.connect();
try {
  await client.query(sql);
  const res = await client.query(`
    select table_name from information_schema.tables
    where table_schema = 'public' and table_name in ('profiles', 'matches')
    order by table_name;
  `);
  console.log("✓ Supabase migration applied. Public tables verified:", res.rows.map((r) => r.table_name));
} finally {
  await client.end();
}
