// Vercel serverless entry point for the Laptop Zone API.
//
// Vercel detects Express from a root entry file (app.*, index.*, or server.*)
// that imports express, and runs the whole app as a single Vercel Function.
// `index.*` is checked before `server.*`, so importing express here keeps this
// file as the deployment entry, while `server.js` remains the local-dev and
// test entry (npm start / npm run dev / npm test all use server.js directly).
const express = require("express");

const { app } = require("./server");
const { config, validateServerEnv } = require("./config/env");
const { connectDB } = require("./config/db");

// Surface configuration problems (e.g. missing MONGODB_URI / JWT_SECRET /
// CLIENT_URL in production) in the Vercel runtime logs without failing the
// import. connectDB below reports connection failures per request.
try {
  validateServerEnv();
} catch (error) {
  console.error(`[vercel] Invalid server configuration: ${error.message}`);
}

// Lazy MongoDB connection for serverless requests:
// - connectDB caches one in-flight attempt and reuses an already-open
//   connection, so concurrent invocations (Fluid compute) share a single
//   connection instead of opening duplicates.
// - On failure it resets its cached promise, so the next request retries.
// - This runs only in the Vercel entry; unit tests import `app` directly from
//   ./server and never touch this handler.
module.exports = async function vercelHandler(request, response) {
  try {
    await connectDB(config.mongodbUri);
  } catch (error) {
    console.error(`[vercel] MongoDB connection failed: ${error.message}`);
    if (!response.headersSent) {
      response.status(503).json({
        success: false,
        message: "Service temporarily unavailable.",
      });
    }
    return;
  }

  return app(request, response);
};
