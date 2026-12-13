"use strict";
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../server/database.cjs");
const { createGoogleAuth, safeNext } = require("../server/google-auth.cjs");
const savedEnv = { ...process.env };
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "midi-google-test-"));
delete process.env.DATABASE_URL;
process.env.ACCOUNT_DATA_DIR = dataDir;
process.env.APP_ORIGIN = "http://localhost:3000";
process.env.GOOGLE_CLIENT_ID = "test-client";
process.env.GOOGLE_CLIENT_SECRET = "test-secret";
const db = openDatabase();
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
let identity, sessionUser = null, lastAuth;
const profile = value => ({ displayName: value.displayName || "", fullName: value.fullName || "" });
const handler = createGoogleAuth({ db, profile, hash, checkAttempts() {},
  user: async () => sessionUser,
  async startSession(req, res, id) { res.setHeader("Set-Cookie", `midi_session=${id}; HttpOnly`); },
  clientFactory: settings => ({
    generateAuthUrl(input) { lastAuth = input; return "https://accounts.google.com/o/oauth2/v2/auth?state=" + input.state; },
    async getToken(input) { assert(input.codeVerifier); assert.equal(input.redirect_uri, settings.callback); return { tokens: { id_token: "test-token" } }; },
    async verifyIdToken(input) { assert.equal(input.audience, "test-client"); return { getPayload: () => identity }; }
  })
});
function response() {
  return { headers: {}, status: 0, body: "", setHeader(k,v) { this.headers[k.toLowerCase()] = v; },
    getHeader(k) { return this.headers[k.toLowerCase()]; },
    writeHead(status, headers) { this.status = status; for (const [k,v] of Object.entries(headers)) this.setHeader(k,v); },
    end(value = "") { this.body = value; } };
}
async function request(pathname, { method = "GET", cookie = "", origin = process.env.APP_ORIGIN } = {}) {
  const res = response();
  await handler.handle({ method, headers: { cookie, origin } }, res, new URL(pathname, process.env.APP_ORIGIN));
  return res;
}
async function begin(next = "", cookie = "") {
  const res = await request("/api/auth/google/start?next=" + encodeURIComponent(next), { method: "POST", cookie });
  assert.equal(res.status, 200);
  const browser = res.getHeader("Set-Cookie").split(";")[0];
  const state = new URL(JSON.parse(res.body).url).searchParams.get("state");
  identity = { sub: "google-subject", email: "player@example.com", email_verified: true, nonce: lastAuth.nonce, name: "Player" };
  return { state, cookie: browser + (cookie ? "; " + cookie : "") };
}
async function callback(flow, state = flow.state, suffix = "&code=valid-code") {
  return request("/api/auth/google/callback?state=" + state + suffix, { cookie: flow.cookie });
}
after(() => {
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
  for (const key of ["APP_ORIGIN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "DATABASE_URL", "ACCOUNT_DATA_DIR"]) {
    if (savedEnv[key] === undefined) delete process.env[key]; else process.env[key] = savedEnv[key];
  }
});

test("redirects are restricted to the tournament registration page", () => {
  assert.equal(safeNext("https://evil.example/html/registration.html"), "");
  assert.equal(safeNext("//evil.example/html/registration.html"), "");
  assert.equal(safeNext("/html/registration.html?game=cs2"), "/html/registration.html?game=cs2");
});
test("Google flow uses a browser-bound state, nonce and S256 PKCE", async () => {
  const flow = await begin();
  assert.equal(lastAuth.code_challenge_method, "S256");
  const row = await db.prepare("SELECT * FROM oauth_requests WHERE state_hash = ?").get(hash(flow.state));
  assert.equal(row.browser_hash, hash(flow.cookie.split("=")[1]));
  assert.equal(lastAuth.code_challenge, crypto.createHash("sha256").update(row.verifier).digest("base64url"));
});
test("rejects an incorrect origin before beginning OAuth", async () => {
  assert.equal((await request("/api/auth/google/start", { method: "POST", origin: "https://evil.example" })).status, 403);
});
test("creates one account, rotates the session, and consumes state once", async () => {
  const flow = await begin("/html/registration.html?game=cs2");
  const res = await callback(flow);
  assert.equal(res.getHeader("Location"), "/html/registration.html?game=cs2");
  const row = await db.prepare("SELECT * FROM users WHERE email = ?").get(identity.email);
  assert(row);
  assert.equal(row.password_hash, "");
  assert.equal(JSON.parse(row.profile).displayName, "Player");
  assert(res.getHeader("Set-Cookie").some(cookie => cookie.startsWith("midi_session=")));
  assert(res.getHeader("Set-Cookie").some(cookie => cookie.startsWith("midi_google=;")));
  assert.match((await callback(flow)).getHeader("Location"), /oauth_error=expired/);
  const again = await begin();
  assert.equal((await callback(again)).getHeader("Location"), "/html/account.html");
  assert.equal((await db.prepare("SELECT * FROM users").all()).length, 1);
});
test("does not trust an email match to automatically link a Google identity", async () => {
  const flow = await begin();
  identity.sub = "different-subject";
  assert.match((await callback(flow)).getHeader("Location"), /oauth_error=existing_account/);
  assert.equal(await db.prepare("SELECT * FROM google_accounts WHERE subject = ?").get(identity.sub), undefined);
});
test("rejects unverified email, incorrect nonce, wrong browser, expired state and provider denial", async () => {
  let flow = await begin(); identity.email_verified = false;
  assert.match((await callback(flow)).getHeader("Location"), /oauth_error=failed/);
  flow = await begin(); identity.nonce = "wrong";
  assert.match((await callback(flow)).getHeader("Location"), /oauth_error=failed/);
  flow = await begin();
  assert.match((await callback({ ...flow, cookie: "midi_google=another-browser" })).getHeader("Location"), /oauth_error=expired/);
  await db.prepare("UPDATE oauth_requests SET expires_at = 0 WHERE state_hash = ?").run(hash(flow.state));
  assert.match((await callback(flow)).getHeader("Location"), /oauth_error=expired/);
  flow = await begin();
  assert.match((await callback(flow, flow.state, "&error=access_denied")).getHeader("Location"), /oauth_error=cancelled/);
});
test("links an existing password account only within its authenticated session", async () => {
  await db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)").run("local-user", "local@example.com", "hash", "salt", "{}", new Date().toISOString());
  sessionUser = await db.prepare("SELECT * FROM users WHERE id = ?").get("local-user");
  let flow = await begin("", "midi_session=original-session");
  identity.sub = "local-google"; identity.email = "other@example.com";
  assert.match((await callback(flow)).getHeader("Location"), /oauth_error=email_mismatch/);
  flow = await begin("", "midi_session=original-session");
  identity.sub = "local-google"; identity.email = "local@example.com";
  assert.match((await callback({ ...flow, cookie: flow.cookie.replace("original-session", "changed-session") })).getHeader("Location"), /oauth_error=link_session/);
  flow = await begin("", "midi_session=original-session");
  identity.sub = "local-google"; identity.email = "local@example.com";
  assert.equal((await callback(flow)).getHeader("Location"), "/html/account.html");
  assert.equal((await db.prepare("SELECT * FROM google_accounts WHERE subject = ?").get("local-google")).user_id, "local-user");
  sessionUser = null;
});
test("missing configuration disables Google sign-in while keeping other accounts available", async () => {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.GOOGLE_CLIENT_SECRET;
  assert.equal(JSON.parse((await request("/api/auth/google/status")).body).enabled, false);
  assert.equal((await request("/api/auth/google/start", { method: "POST" })).status, 503);
  process.env.GOOGLE_CLIENT_SECRET = secret;
});
