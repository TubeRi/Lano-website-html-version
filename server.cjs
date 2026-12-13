"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { openDatabase } = require("./server/database.cjs");
const { createGoogleAuth } = require("./server/google-auth.cjs");
const scrypt = promisify(crypto.scrypt);
const staticRoot = path.join(__dirname, "src", "front-end");
const db = openDatabase();
const googleAuth = createGoogleAuth({ db, user, startSession, profile, hash, checkAttempts });

const games = {
  cs2: "Counter-Strike 2", lol: "League of Legends", valorant: "VALORANT",
  tft: "Teamfight Tactics", tekken: "Tekken", fifa: "FIFA",
  "hearts-of-iron": "Hearts of Iron IV", "nba-2k": "NBA 2K"
};
const teamGames = new Set(["cs2", "lol", "valorant"]);
const attempts = new Map();
function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}
function json(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}
function text(value, max = 150, required = false) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") fail(400, "Invalid text field.");
  value = value.trim();
  if (value.length > max || (required && !value)) fail(400, "Check required fields and their lengths.");
  return value;
}
function email(value) {
  const result = text(value, 254, true).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail(400, "Enter a valid email address.");
  return result;
}
function age(value, required = false) {
  if (!required && (value === "" || value === null || value === undefined)) return null;
  const result = Number(value);
  if (!Number.isInteger(result) || result < 1 || result > 120) fail(400, "Enter a valid age.");
  return result;
}
async function body(req) {
  if (!req.headers["content-type"]?.startsWith("application/json")) fail(415, "Send JSON data.");
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) fail(413, "Request is too large.");
    chunks.push(chunk);
  }
  let result;
  try { result = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { fail(400, "Invalid JSON data."); }
  if (!result || typeof result !== "object" || Array.isArray(result)) fail(400, "Invalid request.");
  return result;
}
function token(req) {
  const cookie = (req.headers.cookie || "").split(";").find(part => part.trim().startsWith("midi_session="));
  return cookie ? cookie.trim().slice("midi_session=".length) : "";
}
function hash(value) { return crypto.createHash("sha256").update(value).digest("hex"); }
async function user(req) {
  const session = token(req);
  if (!session) return null;
  return (await db.prepare(`SELECT u.* FROM users u JOIN sessions s ON s.user_id = u.id
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(hash(session), Date.now())) || null;
}
async function requireUser(req) {
  const current = await user(req);
  if (!current) fail(401, "Sign in to continue.");
  return current;
}
function account(current) {
  return { id: current.id, email: current.email, profile: JSON.parse(current.profile), createdAt: current.created_at };
}
function cookie(res, value, maxAge) {
  const secure = process.env.COOKIE_SECURE === "true" || process.env.APP_ORIGIN?.startsWith("https://") ? "; Secure" : "";
  res.setHeader("Set-Cookie", `midi_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`);
}
async function startSession(req, res, id) {
  await db.prepare("DELETE FROM sessions WHERE expires_at <= ? OR token_hash = ?").run(Date.now(), hash(token(req)));
  const session = crypto.randomBytes(32).toString("hex");
  await db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(hash(session), id, Date.now() + 7 * 86400000);
  cookie(res, session, 7 * 86400);
}
function checkAttempts(req) {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
  const key = req.socket.remoteAddress;
  const entry = attempts.get(key) || { count: 0, until: now + 15 * 60000 };
  if (entry.count >= 20) fail(429, "Too many sign-in attempts. Try again in 15 minutes.");
  entry.count++;
  attempts.set(key, entry);
}
function profile(input) {
  return {
    fullName: text(input.fullName), displayName: text(input.displayName, 80),
    age: age(input.age), phone: text(input.phone, 40),
    discordUsername: text(input.discordUsername, 100),
    challengermodeUsername: text(input.challengermodeUsername, 100),
    bio: text(input.bio, 1000)
  };
}
function registration(input) {
  const id = input.tournament?.id;
  if (!Object.hasOwn(games, id)) fail(400, "Choose a valid tournament.");
  const result = {
    schemaVersion: 2, tournament: { id, name: games[id] },
    participant: {
      fullName: text(input.participant?.fullName, 150, true),
      email: email(input.participant?.email), age: age(input.participant?.age, true),
      phone: text(input.participant?.phone, 40, true)
    },
    accounts: {
      discordUsername: text(input.accounts?.discordUsername, 100, true),
      challengermodeUsername: text(input.accounts?.challengermodeUsername, 100, true)
    }
  };
  const ranks = value => ({ current: text(value?.current, 100, true), highest: text(value?.highest, 100, true) });
  if (teamGames.has(id)) {
    if (!Array.isArray(input.team?.players) || input.team.players.length < 1) fail(400, "Enter one player for testing or a full team of five.");
    result.team = {
      name: text(input.team.name, 100, true),
      players: input.team.players.slice(0, 1).map((player, index) => ({
        number: index + 1, inGameId: text(player.inGameId, 100, true), ranks: ranks(player.ranks)
      }))
    };
  } else result.ranks = ranks(input.ranks);
  return result;
}
function registrationView(row) {
  return { id: row.id, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at, data: JSON.parse(row.data) };
}

async function api(req, res, url) {
  if (!["GET", "HEAD"].includes(req.method)) {
    if (req.headers["sec-fetch-site"] === "cross-site") fail(403, "Cross-site request blocked.");
    if (req.headers.origin) {
      let origin;
      try { origin = new URL(req.headers.origin); } catch { fail(403, "Invalid origin."); }
      if (origin.host !== req.headers.host) fail(403, "Invalid origin.");
    }
  }
  if (await googleAuth.handle(req, res, url)) return;
  if (req.method === "POST" && ["/api/auth/signup", "/api/auth/login"].includes(url.pathname)) {
    checkAttempts(req);
    const input = await body(req);
    const address = email(input.email);
    if (typeof input.password !== "string" || input.password.length < 6 || input.password.length > 128) {
      fail(400, "Use a password between 6 and 128 characters.");
    }
    let current;
    if (url.pathname.endsWith("signup")) {
      const username = text(input.username ?? input.fullName, 80, true);
      const salt = crypto.randomBytes(16).toString("hex");
      const passwordHash = (await scrypt(input.password, salt, 64)).toString("hex");
      const id = crypto.randomUUID();
      try {
        await db.prepare("INSERT INTO users (id, email, password_hash, salt, profile, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, address, passwordHash, salt,
          JSON.stringify(profile({ displayName: username })), new Date().toISOString());
      } catch (error) {
        if ((error.code === "23505" || error.code?.startsWith("ERR_SQLITE")) && await db.prepare("SELECT id FROM users WHERE email = ?").get(address)) {
          fail(409, "An account already uses this email. Sign in instead.");
        }
        throw error;
      }
      current = await db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    } else {
      current = await db.prepare("SELECT * FROM users WHERE email = ?").get(address);
      const check = await scrypt(input.password, current?.salt || "unknown-account-salt", 64);
      if (!current || current.password_hash.length !== 128 || !crypto.timingSafeEqual(check, Buffer.from(current.password_hash, "hex"))) {
        fail(401, "Email or password is incorrect.");
      }
    }
    await startSession(req, res, current.id);
    return json(res, 200, { user: account(current) });
  }
  if (url.pathname === "/api/auth/logout" && req.method === "POST") {
    await db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token(req)));
    cookie(res, "", 0);
    return json(res, 200, { ok: true });
  }
  const leaderboardMatch = url.pathname.match(/^\/api\/games\/(snake|tetris|pacman|memory)\/leaderboard$/);
  if (leaderboardMatch && req.method === "GET") {
    const game = leaderboardMatch[1];
    const mode = game === "memory" ? (url.searchParams.get("mode") || "pairs") : "";
    if (game === "memory" && !["pairs", "triples"].includes(mode)) fail(400, "Invalid memory mode.");
    const offset = Number(url.searchParams.get("offset") || 0);
    if (!Number.isSafeInteger(offset) || offset < 0) fail(400, "Invalid page.");
    const order = game === "memory" ? "ASC" : "DESC";
    const rows = await db.prepare(
      "WITH candidates AS (SELECT id, user_id, score, played_at FROM web_game_results WHERE game_id = ? AND mode = ? " +
      "UNION ALL SELECT 'legacy-snake-' || user_id AS id, user_id, best_score AS score, updated_at AS played_at FROM game_scores WHERE game_id = 'snake' AND ? = 'snake'), " +
      "ranked AS (SELECT user_id, score, played_at, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY score " + order + ", played_at ASC, id ASC) AS position FROM candidates) " +
      "SELECT r.user_id, r.score, r.played_at, u.profile FROM ranked r JOIN users u ON u.id = r.user_id WHERE r.position = 1 " +
      "ORDER BY r.score " + order + ", r.played_at ASC, r.user_id ASC LIMIT 25 OFFSET ?").all(game, mode, game, offset);
    return json(res, 200, { entries: rows.map((row, index) => {
      const details = JSON.parse(row.profile);
      return { rank: offset + index + 1, username: details.displayName || "Player", score: row.score, playedAt: row.played_at };
    }), hasMore: rows.length === 25 });
  }
  const current = await requireUser(req);
  if (url.pathname === "/api/games/results") {
    if (req.method === "POST") {
      const input = await body(req);
      if (input.userId !== current.id) fail(409, "Your account changed. Start a new game to save a result.");
      if (!["snake", "tetris", "pacman", "memory"].includes(input.gameId) || !Number.isSafeInteger(input.score) || input.score < 0 || input.score > 1000000000) fail(400, "Invalid game result.");
      if (typeof input.id !== "string" || !/^[a-f0-9-]{36}$/i.test(input.id)) fail(400, "Invalid result ID.");
      const mode = input.gameId === "memory" ? input.mode : "";
      if (input.gameId === "memory" && (!["pairs", "triples"].includes(mode) || input.score < 1)) fail(400, "Invalid memory result.");
      await db.prepare("INSERT INTO web_game_results (id, user_id, game_id, score, mode, played_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING")
        .run(input.id, current.id, input.gameId, input.score, mode, new Date().toISOString());
      return json(res, 200, { ok: true });
    }
    if (req.method !== "GET") fail(405, "Method not allowed.");
    const game = url.searchParams.get("game");
    if (game && !["snake", "tetris", "pacman", "memory"].includes(game)) fail(400, "Invalid game.");
    const offset = Number(url.searchParams.get("offset") || 0);
    if (!Number.isSafeInteger(offset) || offset < 0) fail(400, "Invalid page.");
    const results = game
      ? await db.prepare("SELECT id, game_id, score, mode, played_at FROM web_game_results WHERE user_id = ? AND game_id = ? ORDER BY played_at DESC, id DESC LIMIT 50 OFFSET ?").all(current.id, game, offset)
      : await db.prepare("SELECT id, game_id, score, mode, played_at FROM web_game_results WHERE user_id = ? ORDER BY played_at DESC, id DESC LIMIT 50 OFFSET ?").all(current.id, offset);
    const best = await db.prepare("SELECT game_id, mode, MIN(score) AS lowest, MAX(score) AS highest, COUNT(*) AS runs FROM web_game_results WHERE user_id = ? GROUP BY game_id, mode").all(current.id);
    return json(res, 200, { results, best, hasMore: results.length === 50 });
  }
  if (url.pathname === "/api/games/snake/score") {
    if (req.method === "POST") {
      const input = await body(req);
      if (input.userId !== current.id) fail(409, "Your account changed. Start a new game to save a score.");
      if (!Number.isInteger(input.score) || input.score < 0 || input.score > 597) fail(400, "Invalid Snake score.");
      await db.prepare(`INSERT INTO game_scores (user_id, game_id, best_score, updated_at) VALUES (?, 'snake', ?, ?)
        ON CONFLICT(user_id, game_id) DO UPDATE SET best_score = MAX(game_scores.best_score, excluded.best_score), updated_at = excluded.updated_at`)
        .run(current.id, input.score, new Date().toISOString());
    } else if (req.method !== "GET") fail(405, "Method not allowed.");
    const saved = await db.prepare("SELECT best_score FROM game_scores WHERE user_id = ? AND game_id = 'snake'").get(current.id);
    return json(res, 200, { userId: current.id, bestScore: saved?.best_score || 0 });
  }
  if (url.pathname === "/api/me" && req.method === "GET") return json(res, 200, { user: account(current) });
  if (url.pathname === "/api/me" && req.method === "PUT") {
    const updated = profile(await body(req));
    await db.prepare("UPDATE users SET profile = ? WHERE id = ?").run(JSON.stringify(updated), current.id);
    return json(res, 200, { user: { ...account(current), profile: updated } });
  }
  if (url.pathname === "/api/registrations" && req.method === "GET") {
    const rows = await db.prepare("SELECT * FROM registrations WHERE user_id = ? ORDER BY created_at DESC").all(current.id);
    return json(res, 200, { registrations: rows.map(registrationView) });
  }
  if (url.pathname === "/api/registrations" && req.method === "POST") {
    const data = registration(await body(req));
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    data.createdAt = now;
    await db.prepare(`INSERT INTO registrations (id, user_id, game_id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, game_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`).run(
      id, current.id, data.tournament.id, JSON.stringify(data), now, now);
    const saved = await db.prepare("SELECT * FROM registrations WHERE user_id = ? AND game_id = ?").get(current.id, data.tournament.id);
    return json(res, 200, { registration: registrationView(saved) });
  }
  const match = url.pathname.match(/^\/api\/registrations\/([^/]+)$/);
  if (match) {
    const saved = await db.prepare("SELECT * FROM registrations WHERE id = ? AND user_id = ?").get(match[1], current.id);
    if (!saved) fail(404, "Registration not found.");
    if (req.method === "PATCH") {
      const input = await body(req);
      if (!["registered", "played"].includes(input.status)) fail(400, "Invalid tournament status.");
      await db.prepare("UPDATE registrations SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?").run(
        input.status, new Date().toISOString(), saved.id, current.id);
      return json(res, 200, { ok: true });
    }
  }
  fail(404, "Page not found.");
}
const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    await db.ready;
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    if (!["GET", "HEAD"].includes(req.method)) fail(405, "Method not allowed.");
    if (url.pathname === "/" || /^\/[a-z-]+\.html$/.test(url.pathname)) {
      const page = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
      res.writeHead(302, { Location: "/html/" + page + url.search });
      return res.end();
    }

    const pathname = url.pathname === "/" ? "/html/index.html" : decodeURIComponent(url.pathname);
    const file = path.resolve(staticRoot, "." + pathname);
    if (!file.startsWith(staticRoot + path.sep)) fail(404, "Page not found.");
    let stat;
    try { stat = await fs.promises.stat(file); } catch { fail(404, "Page not found."); }
    if (!stat.isFile() || !mime[path.extname(file)]) fail(404, "Page not found.");
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] + (path.extname(file) === ".html" ? "; charset=utf-8" : "") });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
  } catch (error) {
    if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : "Something went wrong. Please try again." });
    else res.destroy();
  }
});
if (require.main === module) db.ready.then(() => server.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1", () => {
  console.log(`MIDI website running at http://${process.env.HOST || "127.0.0.1"}:${server.address().port}`);
})).catch(() => {
  console.error("Database startup failed. Check DATABASE_URL and database permissions.");
  process.exitCode = 1;
  db.close();
});


module.exports = { server, db };
