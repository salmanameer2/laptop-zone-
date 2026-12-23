const express = require("express");
const cors = require("cors");

const { config, validateServerEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const inventoryRoutes = require("./routes/inventoryRoutes");
const inquiryRoutes = require("./routes/inquiryRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const adminRoutes = require("./routes/adminRoutes");
const seoRoutes = require("./routes/seoRoutes");
const {
  errorHandler,
  notFoundHandler,
} = require("./middleware/errorMiddleware");
const AppError = require("./utils/AppError");

const app = express();

app.disable("x-powered-by");

app.use((_request, response, next) => {
  response.set("X-Content-Type-Options", "nosniff");
  response.set("X-Frame-Options", "DENY");
  response.set("Referrer-Policy", "no-referrer");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        // Non-browser clients such as curl or server-to-server requests.
        return callback(null, true);
      }

      if (config.clientUrls.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new AppError("Origin is not allowed by CORS policy.", 403),
      );
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset", "Retry-After"],
    maxAge: 600,
  }),
);

app.use(express.json({ limit: "100kb", strict: true }));

app.get("/api/health", (_request, response) => {
  response.status(200).json({
    success: true,
    status: "ok",
    message: "Laptop Zone API is running.",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", (_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});
app.use("/api/auth", authRoutes);

app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/admin", adminRoutes);

// SEO endpoints served from the API origin (sitemap.xml, robots.txt).
app.use("/", seoRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  validateServerEnv();

  await connectDB(config.mongodbUri);

  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(config.port, () => resolve(instance));
    instance.once("error", reject);
  });

  console.log(
    `[server] Laptop Zone API listening on port ${config.port} (${config.nodeEnv}).`,
  );

  let shuttingDown = false;

  function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`[server] ${signal} received. Shutting down...`);

    const forceExitTimer = setTimeout(() => {
      console.error("[server] Shutdown timed out.");
      process.exit(1);
    }, 10000);
    if (typeof forceExitTimer.unref === "function") forceExitTimer.unref();

    server.close(async () => {
      try {
        await disconnectDB();
      } catch (error) {
        console.error("[db] Error while closing the connection.");
      }
      process.exit(0);
    });
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`[server] Failed to start: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { app, startServer };
