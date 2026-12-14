"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

function load(configured) {
  const sandbox = { exports: {}, URL, process: { env: configured ? { DATABASE_URL: "test", APP_ORIGIN: "https://midi.example" } : {} },
    require(name) {
      if (name === "serverless-http") return () => async event => ({ statusCode: 200, event });
      if (name === "../../server.cjs") return { server: { listeners: () => [() => {}] } };
      throw new Error("Unexpected import");
    } };
  vm.runInNewContext(fs.readFileSync(require.resolve("../netlify/functions/api.js"), "utf8"), sandbox);
  return sandbox.exports.handler;
}
test("Netlify refuses an unconfigured backend instead of using local storage", async () => {
  assert.equal((await load(false)({}, {})).statusCode, 503);
});
test("Netlify preserves original API routes and callback query parameters", async () => {
  const handler = load(true);
  const result = await handler({ rawUrl: "https://midi.example/api/auth/google/callback?code=example&state=state",
    path: "/.netlify/functions/api/auth/google/callback", queryStringParameters: { code: "example", state: "state" } }, {});
  assert.equal(result.event.path, "/api/auth/google/callback");
  assert.equal(result.event.queryStringParameters.state, "state");
  const rewritten = await handler({ path: "/.netlify/functions/api/games/results", httpMethod: "POST", body: "{}" }, {});
  assert.equal(rewritten.event.path, "/api/games/results");
  assert.equal(rewritten.event.httpMethod, "POST");
  assert.equal(rewritten.event.body, "{}");
});
