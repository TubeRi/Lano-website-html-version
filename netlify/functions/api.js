"use strict";

// Reuse the same account/game API and Neon pool across warm invocations.
let application;
exports.handler = async (event, context) => {
  if (!process.env.DATABASE_URL || !process.env.APP_ORIGIN) {
    return { statusCode: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Account services need DATABASE_URL and APP_ORIGIN configured on Netlify." }) };
  }
  if (!application) {
    const serverless = require("serverless-http");
    const { server } = require("../../server.cjs");
    application = serverless(server.listeners("request")[0]);
  }
  // Netlify rewrites /api/* to this function. Preserve the application's API path.
  const original = event.rawUrl ? new URL(event.rawUrl).pathname : event.path;
  const pathname = original.startsWith("/api/") ? original : original.replace(/^\/\.netlify\/functions\/api\/?/, "/api/");
  context.callbackWaitsForEmptyEventLoop = false;
  return application({ ...event, path: pathname, rawPath: pathname }, context);
};
