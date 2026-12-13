"use strict";
const fs = require("node:fs");
const path = require("node:path");

const schema = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    salt TEXT NOT NULL, profile TEXT NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS game_scores (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_id TEXT NOT NULL, best_score INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL, PRIMARY KEY(user_id, game_id)
  );
  CREATE TABLE IF NOT EXISTS web_game_results (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_id TEXT NOT NULL, score INTEGER NOT NULL, mode TEXT NOT NULL DEFAULT '', played_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS web_results_user ON web_game_results(user_id, game_id, played_at);
  CREATE TABLE IF NOT EXISTS registrations (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game_id TEXT NOT NULL, data TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'registered',
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(user_id, game_id)
  );
  CREATE TABLE IF NOT EXISTS google_accounts (
    subject TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS oauth_requests (
    state_hash TEXT PRIMARY KEY, browser_hash TEXT NOT NULL, nonce TEXT NOT NULL,
    verifier TEXT NOT NULL, next_path TEXT NOT NULL,
    link_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    session_hash TEXT NOT NULL, expires_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS oauth_expiry ON oauth_requests(expires_at);
`;

function qualify(sql) {
  return sql.replace(/\b(users|sessions|game_scores|web_game_results|registrations|google_accounts|oauth_requests)\b/g, "midi.$1");
}

function postgresAdapter(client) {
  return {
    prepare(sql) {
      let position = 0;
      const statement = qualify(sql).replace(/\?/g, () => `$${++position}`)
        .replace("MAX(midi.game_scores.best_score, excluded.best_score)", "GREATEST(midi.game_scores.best_score, excluded.best_score)");
      return {
        async get(...values) { return (await client.query(statement, values)).rows[0]; },
        async all(...values) { return (await client.query(statement, values)).rows; },
        async run(...values) { return client.query(statement, values); }
      };
    }
  };
}

function openDatabase() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require("pg");
    const connection = new URL(process.env.DATABASE_URL);
    // Neon connections must validate the server certificate.
    for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) connection.searchParams.delete(key);
    const pool = new Pool({ connectionString: connection.href, ssl: { rejectUnauthorized: true },
      enableChannelBinding: true, max: 5, connectionTimeoutMillis: 15000 });
    pool.on("error", () => console.error("The database connection was interrupted."));
    const db = postgresAdapter(pool);
    db.kind = "neon";
    db.ready = (async () => {
      await pool.query("CREATE SCHEMA IF NOT EXISTS midi");
      await pool.query(qualify(schema));
    })();
    db.transaction = async work => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await work(postgresAdapter(client));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally { client.release(); }
    };
    db.close = () => pool.end();
    return db;
  }
  const { DatabaseSync } = require("node:sqlite");
  const dataDir = process.env.ACCOUNT_DATA_DIR || path.join(__dirname, "..", "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const sqlite = new DatabaseSync(path.join(dataDir, "accounts.sqlite"));
  sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;" + schema);
  // Serialize transactions so async callbacks cannot interleave on one connection.
  let queue = Promise.resolve();
  return {
    kind: "sqlite", ready: Promise.resolve(),
    prepare: sql => ({
      async get(...values) { await queue; return sqlite.prepare(sql).get(...values); },
      async all(...values) { await queue; return sqlite.prepare(sql).all(...values); },
      async run(...values) { await queue; return sqlite.prepare(sql).run(...values); }
    }),
    transaction(work) {
      const result = queue.then(async () => {
        sqlite.exec("BEGIN IMMEDIATE");
        try {
          const value = await work(sqlite);
          sqlite.exec("COMMIT");
          return value;
        } catch (error) { sqlite.exec("ROLLBACK"); throw error; }
      });
      queue = result.catch(() => {});
      return result;
    },
    close() { sqlite.close(); }
  };
}
module.exports = { openDatabase };
