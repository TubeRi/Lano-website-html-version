"use strict";
const fs = require("node:fs");
const path = require("node:path");
const env = path.join(__dirname, "..", ".env");
if (fs.existsSync(env)) process.loadEnvFile(env);
async function main() {
  if (!process.env.DATABASE_URL) { console.error("Neon is not configured. Set DATABASE_URL in .env."); process.exitCode = 1; return; }
  const db = require("../server/database.cjs").openDatabase();
  try {
    await db.ready;
    for (const table of ["users", "google_accounts", "game_scores", "web_game_results", "registrations"]) {
      const row = await db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get();
      console.log(`${table}: ${row.total} records`);
    }
    console.log("Neon connected. All account and game-result tables are ready.");
  } finally { await db.close(); }
}
main().catch(() => { console.error("Neon connection failed. Check DATABASE_URL, network access, and database permissions."); process.exitCode = 1; });
