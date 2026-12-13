"use strict";
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Readable } = require("node:stream");
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "midi-account-api-"));
process.env.ACCOUNT_DATA_DIR = dataDir;
process.env.DATABASE_URL = "";
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;
const { server, db } = require("../server.cjs");
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;
after(() => { db.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
function request(url, method = "GET", input, cookie = "", origin = "http://localhost:3000") {
  return new Promise(resolve => {
    const req = Readable.from(input === undefined ? [] : [Buffer.from(JSON.stringify(input))]);
    req.method = method; req.url = url;
    req.headers = { host: "localhost:3000", origin, cookie, "content-type": "application/json" };
    req.socket = { remoteAddress: "127.0.0.1" };
    const res = { headers: {}, headersSent: false,
      setHeader(k,v) { this.headers[k.toLowerCase()] = v; },
      getHeader(k) { return this.headers[k.toLowerCase()]; },
      writeHead(status, headers) { this.status = status; this.headersSent = true; for (const [k,v] of Object.entries(headers)) this.setHeader(k,v); },
      end(value) { this.data = JSON.parse(value); resolve(this); } };
    server.emit("request", req, res);
  });
}
test("existing password accounts, sessions, profiles, scores and tournament registration still work", async () => {
  assert.equal((await request("/api/me")).status, 401);
  const signup = await request("/api/auth/signup", "POST", { email: "tester@example.com", username: "Tester", password: "abcdef" });
  assert.equal(signup.status, 200);
  const id = signup.data.user.id;
  let cookie = signup.headers["set-cookie"].split(";")[0];
  assert.match(signup.headers["set-cookie"], /HttpOnly; SameSite=Lax/);
  assert.equal((await request("/api/me", "GET", undefined, cookie)).data.user.id, id);
  assert.equal((await request("/api/auth/signup", "POST", { email: "tester@example.com", username: "Tester", password: "abcdef" })).status, 409);
  assert.equal((await request("/api/auth/login", "POST", { email: "tester@example.com", password: "wrong-password" })).status, 401);
  const login = await request("/api/auth/login", "POST", { email: "tester@example.com", password: "abcdef" }, cookie);
  assert.equal(login.status, 200);
  const previous = cookie;
  cookie = login.headers["set-cookie"].split(";")[0];
  assert.notEqual(cookie, previous);
  assert.equal((await request("/api/me", "GET", undefined, previous)).status, 401);
  assert.equal((await request("/api/me", "PUT", { displayName: "New name" }, cookie)).data.user.profile.displayName, "New name");
  assert.equal((await request("/api/games/snake/score", "POST", { userId: id, score: 8 }, cookie)).data.bestScore, 8);
  assert.equal((await request("/api/games/snake/score", "POST", { userId: id, score: 4 }, cookie)).data.bestScore, 8);
  const registration = { tournament: { id: "tft" }, participant: { fullName: "Player", email: "tester@example.com", age: 20, phone: "123456789" }, accounts: { discordUsername: "tester", challengermodeUsername: "tester" }, ranks: { current: "Gold", highest: "Platinum" } };
  assert.equal((await request("/api/registrations", "POST", registration, cookie)).status, 200);
  const list = await request("/api/registrations", "GET", undefined, cookie);
  assert.equal(list.data.registrations.length, 1);
  const registeredId = list.data.registrations[0].id;
  assert.equal((await request("/api/registrations/" + registeredId, "PATCH", { status: "played" }, cookie)).status, 200);
  for (const gameId of ["cs2", "lol", "valorant", "tft", "tekken", "fifa", "hearts-of-iron", "nba-2k"]) {
    const one = { ...registration, tournament: { id: gameId } };
    if (["cs2", "lol", "valorant"].includes(gameId)) one.team = { name: "Test team", players: [{ inGameId: "Player#1234", ranks: { current: "Gold", highest: "Gold" } }] };
    const result = await request("/api/registrations", "POST", one, cookie);
    assert.equal(result.status, 200, "Single-player registration failed for " + gameId);
    if (one.team) assert.equal(result.data.registration.data.team.players.length, 1);
  }
  for (const gameId of ["snake", "tetris", "pacman", "memory"]) {
    const result = { id: require("node:crypto").randomUUID(), userId: id, gameId, score: 12, mode: gameId === "memory" ? "pairs" : "" };
    assert.equal((await request("/api/games/results", "POST", result, cookie)).status, 200);
    await request("/api/games/results", "POST", result, cookie);
    const history = await request("/api/games/results?game=" + gameId, "GET", undefined, cookie);
    assert.equal(history.data.results.length, 1);
    assert.equal(history.data.results[0].score, 12);
    assert(!Number.isNaN(Date.parse(history.data.results[0].played_at)));
    assert.equal((await request("/api/games/results", "POST", { ...result, userId: "another-user" }, cookie)).status, 409);
  }
  const leaderboard = await request("/api/games/tetris/leaderboard");
  assert.equal(leaderboard.status, 200);
  assert.equal(leaderboard.data.entries.length, 1);
  assert.equal(leaderboard.data.entries[0].username, "New name");
  assert.equal(leaderboard.data.entries[0].score, 12);
  assert.equal(Object.hasOwn(leaderboard.data.entries[0], "email"), false);
  assert.equal(Object.hasOwn(leaderboard.data.entries[0], "user_id"), false);
  const higher = { id: require("node:crypto").randomUUID(), userId: id, gameId: "tetris", score: 500 };
  await request("/api/games/results", "POST", higher, cookie);
  const ranked = await request("/api/games/tetris/leaderboard");
  assert.equal(ranked.data.entries.length, 1);
  assert.equal(ranked.data.entries[0].score, 500);
  assert.equal((await request("/api/games/tetris/leaderboard?offset=-1")).status, 400);
  for (const gameId of ["snake", "pacman", "memory"]) {
    const result = { id: require("node:crypto").randomUUID(), userId: id, gameId, score: gameId === "memory" ? 8 : 500, mode: gameId === "memory" ? "pairs" : "" };
    await request("/api/games/results", "POST", result, cookie);
    const publicScores = await request("/api/games/" + gameId + "/leaderboard");
    assert.equal(publicScores.status, 200);
    assert.equal(publicScores.data.entries.length, 1);
    assert.equal(publicScores.data.entries[0].score, result.score);
    const personal = await request("/api/games/results?game=" + gameId, "GET", undefined, cookie);
    assert.equal(personal.data.results.length, 2);
  }
  assert.equal((await request("/api/games/memory/leaderboard?mode=triples")).data.entries.length, 0);
  const another = await request("/api/auth/signup", "POST", { email: "another@example.com", username: "Another", password: "abcdef" });
  const otherCookie = another.headers["set-cookie"].split(";")[0];
  assert.equal((await request("/api/games/results", "GET", undefined, otherCookie)).data.results.length, 0);
  assert.equal((await request("/api/auth/logout", "POST", {}, cookie)).status, 200);
  assert.equal((await request("/api/me", "GET", undefined, cookie)).status, 401);
});
test("Google-only users cannot log in through an empty or guessed password", async () => {
  await db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)").run("google-only", "google@example.com", "", "", "{}", new Date().toISOString());
  assert.equal((await request("/api/auth/login", "POST", { email: "google@example.com", password: "abcdef" })).status, 401);
});
test("cross-origin mutations are blocked and Google reports missing setup", async () => {
  assert.equal((await request("/api/auth/login", "POST", {}, "", "https://evil.example")).status, 403);
  const status = await request("/api/auth/google/status");
  assert.equal(status.status, 200);
  assert.equal(status.data.enabled, false);
});
