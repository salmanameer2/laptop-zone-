const mongoose = require("mongoose");

const DEFAULT_CONNECT_OPTIONS = Object.freeze({
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
});

let connectionListenersAttached = false;

/**
 * Caches the in-flight MongoDB connection attempt so that concurrent calls
 * (for example, multiple cold-start invocations in a serverless environment)
 * share a single connection instead of opening duplicates.
 */
let connectionPromise = null;

/**
 * Removes credentials from anything that may contain a MongoDB URI before it
 * is written to logs or returned in an error message.
 */
function redactSensitiveText(value) {
  return String(value ?? "")
    .replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1***:***@")
    .replace(/([?&]password=)[^&\s]+/gi, "$1***")
    .replace(/\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/g, "[redacted-hash]");
}

function formatDbError(error) {
  const message =
    typeof error === "string" && error
      ? error
      : error && typeof error.message === "string" && error.message
        ? error.message
        : "Unknown MongoDB error";
  return redactSensitiveText(message);
}

function attachConnectionListeners() {
  if (connectionListenersAttached) return;
  connectionListenersAttached = true;

  mongoose.connection.on("error", (error) => {
    console.error(`[db] MongoDB connection error: ${formatDbError(error)}`);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[db] MongoDB disconnected.");
  });

  mongoose.connection.on("reconnected", () => {
    console.log("[db] MongoDB reconnected.");
  });
}

/**
 * Connects to MongoDB using the supplied URI. Never logs the URI, and never
 * includes credentials in thrown error messages.
 */
async function connectDB(uri, options = {}) {
  if (!uri || typeof uri !== "string") {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    throw new Error("MONGODB_URI must use the mongodb:// or mongodb+srv:// scheme.");
  }

  attachConnectionListeners();

  // Reuse an already-open connection.
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Reuse an in-flight connection attempt instead of opening another one.
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(uri, {
      ...DEFAULT_CONNECT_OPTIONS,
      ...options,
    })
    .then(() => {
      console.log("[db] MongoDB connected.");
      return mongoose.connection;
    })
    .catch((error) => {
      connectionPromise = null;
      throw new Error(`MongoDB connection failed: ${formatDbError(error)}`);
    });

  return connectionPromise;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log("[db] MongoDB connection closed.");
  }
  connectionPromise = null;
}

module.exports = {
  connectDB,
  disconnectDB,
  formatDbError,
  redactSensitiveText,
};
