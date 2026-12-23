const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
  path: path.resolve(__dirname, "..", ".env"),
  quiet: true,
});

const DEFAULT_PORT = 5000;
const DEFAULT_JWT_EXPIRES_IN = "2h";
const DEFAULT_DEV_CLIENT_URL = "http://localhost:5173";
const MIN_JWT_SECRET_LENGTH = 32;
const JWT_EXPIRES_IN_PATTERN = /^[1-9]\d*(s|m|h|d|w|y)$/i;
const VALID_ENVIRONMENTS = ["development", "test", "production"];

function readString(name, fallback = "") {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : fallback;
}

function resolveNodeEnv() {
  const value = readString("NODE_ENV", "development").toLowerCase();
  if (!VALID_ENVIRONMENTS.includes(value)) {
    return {
      value: "development",
      error: `NODE_ENV must be one of: ${VALID_ENVIRONMENTS.join(", ")}.`,
    };
  }
  return { value };
}

function resolvePort() {
  const raw = readString("PORT");
  if (!raw) return { value: DEFAULT_PORT };

  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      value: DEFAULT_PORT,
      error: "PORT must be an integer between 1 and 65535.",
    };
  }
  return { value: port };
}

function normalizeOrigin(value) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("unsupported protocol");
  }
  return url.origin;
}

function resolveClientUrls(nodeEnv) {
  const raw = readString("CLIENT_URL");
  const isProduction = nodeEnv === "production";

  if (!raw) {
    return {
      values: isProduction ? [] : [DEFAULT_DEV_CLIENT_URL],
      error: null,
      configured: false,
    };
  }

  const values = [];
  for (const entry of raw.split(",")) {
    const candidate = entry.trim();
    if (!candidate) continue;
    try {
      const origin = normalizeOrigin(candidate);
      if (!values.includes(origin)) values.push(origin);
    } catch {
      return {
        values: [],
        error:
          "CLIENT_URL must contain valid http(s) origins separated by commas.",
        configured: true,
      };
    }
  }

  if (values.length === 0) {
    return {
      values: [],
      error: "CLIENT_URL must contain at least one valid http(s) origin.",
      configured: true,
    };
  }

  return { values, error: null, configured: true };
}

const nodeEnvResult = resolveNodeEnv();
const portResult = resolvePort();
const clientUrlResult = resolveClientUrls(nodeEnvResult.value);

const config = Object.freeze({
  nodeEnv: nodeEnvResult.value,
  isProduction: nodeEnvResult.value === "production",
  port: portResult.value,
  mongodbUri: readString("MONGODB_URI"),
  jwtSecret: readString("JWT_SECRET"),
  jwtExpiresIn: readString("JWT_EXPIRES_IN", DEFAULT_JWT_EXPIRES_IN) || DEFAULT_JWT_EXPIRES_IN,
  clientUrls: Object.freeze(clientUrlResult.values),
  adminEmail: readString("ADMIN_EMAIL").toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || "",
  bcryptSaltRounds: 12,
});

/**
 * Validates the configuration needed to run the API.
 * Throws an error whose message never contains secret values.
 */
function validateServerEnv() {
  const errors = [];

  if (nodeEnvResult.error) errors.push(nodeEnvResult.error);
  if (portResult.error) errors.push(portResult.error);
  if (clientUrlResult.error) errors.push(clientUrlResult.error);

  if (!config.mongodbUri) {
    errors.push(
      "MONGODB_URI is required. Add your MongoDB connection string to Server/.env.",
    );
  } else if (!/^mongodb(\+srv)?:\/\//i.test(config.mongodbUri)) {
    errors.push(
      "MONGODB_URI must use the mongodb:// or mongodb+srv:// scheme.",
    );
  }

  if (!config.jwtSecret) {
    errors.push(
      "JWT_SECRET is required. Add a random secret of at least 32 characters to Server/.env.",
    );
  } else if (Buffer.byteLength(config.jwtSecret, "utf8") < MIN_JWT_SECRET_LENGTH) {
    errors.push(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long.`,
    );
  }

  if (!JWT_EXPIRES_IN_PATTERN.test(config.jwtExpiresIn)) {
    errors.push(
      "JWT_EXPIRES_IN must be a duration such as 30m, 2h, or 7d.",
    );
  }

  if (config.isProduction && !clientUrlResult.configured) {
    errors.push(
      "CLIENT_URL is required in production and must list the allowed frontend origin(s).",
    );
  } else if (config.clientUrls.length === 0) {
    errors.push("CLIENT_URL must contain at least one allowed frontend origin.");
  }

  if (errors.length > 0) {
    const error = new Error(
      `Invalid server configuration:\n- ${errors.join("\n- ")}`,
    );
    error.name = "ConfigurationError";
    throw error;
  }

  return config;
}

module.exports = {
  config,
  validateServerEnv,
};
