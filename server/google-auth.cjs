"use strict";
const crypto = require("node:crypto");

function safeNext(value) {
  if (typeof value !== "string") return "";
  try {
    const target = new URL(value, "https://midi.invalid");
    if (target.origin === "https://midi.invalid" && target.pathname === "/html/registration.html") {
      return target.pathname + target.search;
    }
  } catch {}
  return "";
}
function readCookie(req, name) {
  return (req.headers.cookie || "").split(";").map(part => part.trim())
    .find(part => part.startsWith(name + "="))?.slice(name.length + 1) || "";
}
function redirect(res, target) {
  res.writeHead(303, { Location: target, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  res.end();
}
function problem(code) { const error = new Error(code); error.oauthCode = code; return error; }

function createGoogleAuth({ db, user, startSession, profile, hash, checkAttempts, clientFactory }) {
  function config() {
    const origin = process.env.APP_ORIGIN;
    if (!origin || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return null;
    const parsed = new URL(origin);
    if (parsed.origin !== origin || (parsed.protocol !== "https:" &&
      !(parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname)))) {
      throw new Error("APP_ORIGIN must be an HTTPS origin or a local development origin.");
    }
    return { origin, callback: origin + "/api/auth/google/callback" };
  }
  function client(settings) {
    if (clientFactory) return clientFactory(settings);
    const { OAuth2Client } = require("google-auth-library");
    return new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, settings.callback);
  }
  function browserCookie(res, value, maxAge) {
    const secure = process.env.APP_ORIGIN?.startsWith("https://") ? "; Secure" : "";
    res.setHeader("Set-Cookie", `midi_google=${value}; HttpOnly; SameSite=Lax; Path=/api/auth/google; Max-Age=${maxAge}${secure}`);
  }
  async function resolveAccount(identity, flow, req) {
    const linkedUser = flow.link_user_id ? await user(req) : null;
    if (flow.link_user_id && (linkedUser?.id !== flow.link_user_id ||
      hash(readCookie(req, "midi_session")) !== flow.session_hash)) throw problem("link_session");
    return db.transaction(async connection => {
      const existing = await connection.prepare("SELECT user_id FROM google_accounts WHERE subject = ?").get(identity.sub);
      if (existing) {
        if (flow.link_user_id && existing.user_id !== flow.link_user_id) throw problem("already_linked");
        return existing.user_id;
      }
      const address = identity.email.toLowerCase();
      if (flow.link_user_id) {
        if (linkedUser.email !== address) throw problem("email_mismatch");
        const other = await connection.prepare("SELECT subject FROM google_accounts WHERE user_id = ?").get(linkedUser.id);
        if (other) throw problem("already_linked");
        await connection.prepare("INSERT INTO google_accounts (subject, user_id, created_at) VALUES (?, ?, ?)")
          .run(identity.sub, linkedUser.id, new Date().toISOString());
        return linkedUser.id;
      }
      // Matching email alone cannot link a Google identity to an existing account.
      const account = await connection.prepare("SELECT id FROM users WHERE email = ?").get(address);
      if (account) throw problem("existing_account");
      const id = crypto.randomUUID();
      await connection.prepare("INSERT INTO users (id, email, password_hash, salt, profile, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .run(id, address, "", "", JSON.stringify(profile({
          fullName: String(identity.name || "").slice(0, 150),
          displayName: String(identity.given_name || identity.name || address.split("@")[0]).slice(0, 80)
        })), new Date().toISOString());
      await connection.prepare("INSERT INTO google_accounts (subject, user_id, created_at) VALUES (?, ?, ?)")
        .run(identity.sub, id, new Date().toISOString());
      return id;
    });
  }
  return {
    async handle(req, res, url) {
      if (!url.pathname.startsWith("/api/auth/google/")) return false;
      const settings = config();
      if (url.pathname === "/api/auth/google/status" && req.method === "GET") {
        const current = await user(req);
        const linked = current && await db.prepare("SELECT subject FROM google_accounts WHERE user_id = ?").get(current.id);
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify({ enabled: Boolean(settings), connected: Boolean(linked) }));
        return true;
      }
      if (url.pathname === "/api/auth/google/start" && req.method === "POST") {
        checkAttempts(req);
        if (!settings) {
          res.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
          res.end(JSON.stringify({ error: "Google sign-in is not available yet. Please use email and password." }));
          return true;
        }
        if (req.headers.origin !== settings.origin) {
          res.writeHead(403, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Open the configured website address to continue with Google." }));
          return true;
        }
        // Linking requires a current, authenticated website session.
        const current = await user(req);
        const state = crypto.randomBytes(32).toString("base64url");
        const browser = crypto.randomBytes(32).toString("base64url");
        const nonce = crypto.randomBytes(32).toString("base64url");
        const verifier = crypto.randomBytes(48).toString("base64url");
        const next = safeNext(url.searchParams.get("next"));
        await db.prepare("DELETE FROM oauth_requests WHERE expires_at <= ? OR browser_hash = ?")
          .run(Date.now(), hash(readCookie(req, "midi_google")));
        await db.prepare(`INSERT INTO oauth_requests
          (state_hash, browser_hash, nonce, verifier, next_path, link_user_id, session_hash, expires_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(hash(state), hash(browser), nonce, verifier,
          next, current?.id || null, hash(readCookie(req, "midi_session")), Date.now() + 10 * 60000);
        browserCookie(res, browser, 600);
        const target = client(settings).generateAuthUrl({
          scope: ["openid", "email", "profile"], state, nonce, prompt: "select_account",
          code_challenge: crypto.createHash("sha256").update(verifier).digest("base64url"),
          code_challenge_method: "S256"
        });
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify({ url: target }));
        return true;
      }
      if (url.pathname === "/api/auth/google/callback" && req.method === "GET") {
        browserCookie(res, "", 0);
        let next = "";
        try {
          if (!settings) throw problem("unavailable");
          const state = url.searchParams.get("state");
          const browser = readCookie(req, "midi_google");
          if (!state || state.length > 200 || !browser || browser.length > 200) throw problem("expired");
          // Consume once, atomically, before exchanging the authorization code.
          const flow = await db.prepare(`DELETE FROM oauth_requests WHERE state_hash = ? AND browser_hash = ?
            AND expires_at > ? RETURNING *`).get(hash(state), hash(browser), Date.now());
          if (!flow) throw problem("expired");
          next = flow.next_path;
          if (url.searchParams.has("error")) throw problem("cancelled");
          const code = url.searchParams.get("code");
          if (!code || code.length > 4096) throw problem("failed");
          const oauth = client(settings);
          const { tokens } = await oauth.getToken({ code, codeVerifier: flow.verifier, redirect_uri: settings.callback });
          if (!tokens.id_token) throw problem("failed");
          // The Google library checks signature, issuer, audience and expiry.
          const ticket = await oauth.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
          const identity = ticket.getPayload();
          if (!identity || identity.nonce !== flow.nonce || identity.email_verified !== true ||
            typeof identity.sub !== "string" || !identity.sub || identity.sub.length > 255 ||
            typeof identity.email !== "string" || identity.email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email)) throw problem("failed");
          const id = await resolveAccount(identity, flow, req);
          await startSession(req, res, id);
          // Preserve both cookies when the session helper sets Set-Cookie.
          const sessionCookie = res.getHeader("Set-Cookie");
          browserCookie(res, "", 0);
          res.setHeader("Set-Cookie", [sessionCookie, res.getHeader("Set-Cookie")].flat());
          redirect(res, next || "/html/account.html");
        } catch (error) {
          const allowed = new Set(["link_session", "already_linked", "email_mismatch", "existing_account", "expired", "cancelled", "unavailable"]);
          const message = allowed.has(error.oauthCode) ? error.oauthCode : "failed";
          const target = new URL("/html/account.html", "https://midi.invalid");
          target.searchParams.set("oauth_error", message);
          if (next) target.searchParams.set("next", next);
          redirect(res, target.pathname + target.search);
        }
        return true;
      }
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Page not found." }));
      return true;
    }
  };
}
module.exports = { createGoogleAuth, safeNext };
