"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { openDatabase } = require("../server/database.cjs");
const env = path.join(__dirname, "..", ".env");
if (fs.existsSync(env)) process.loadEnvFile(env);

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env first.");
  const source = path.join(process.env.ACCOUNT_DATA_DIR || path.join(__dirname, "..", "data"), "accounts.sqlite");
  const apply = process.argv.includes("--apply");
  if (!fs.existsSync(source)) throw new Error("No local accounts database was found.");
  const local = new DatabaseSync(source, { readOnly: true });
  const tables = ["users", "google_accounts", "game_scores", "registrations", "web_game_results"];
  const records = tables.map(table => ({ table, rows: local.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(table)
    ? local.prepare(`SELECT * FROM ${table}`).all() : [] }));
  local.close();
  for (const { table, rows } of records) console.log(`${table}: ${rows.length} local records`);
  if (!apply) { console.log("Preview only. Stop the website, then run npm run migrate:neon -- --apply to copy these records."); return; }
  const destination = openDatabase();
  try {
    await destination.ready;
    await destination.transaction(async connection => {
      for (const { table, rows } of records) {
        for (const row of rows) {
          const keys = table === "google_accounts" ? ["subject"] : table === "game_scores" ? ["user_id", "game_id"] : ["id"];
          const existing = await connection.prepare(`SELECT * FROM ${table} WHERE ${keys.map(key => key + " = ?").join(" AND ")}`).get(...keys.map(key => row[key]));
          if (existing) {
            if (Object.keys(row).some(key => String(existing[key]) !== String(row[key]))) throw new Error("A destination record conflicts with local data. No data was copied.");
            continue;
          }
          const columns = Object.keys(row);
          await connection.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...columns.map(column => row[column]));
        }
      }
    });
    console.log("Migration complete. Local data was kept. Users must sign in again because sessions are not copied.");
  } finally { await destination.close(); }
}
main().catch(() => { console.error("Migration stopped. Check your Neon connection and conflicting records. No credentials were printed."); process.exitCode = 1; });
