const crypto = require("crypto");
const cloudinary = require("cloudinary").v2;
const AppError = require("../utils/AppError");

const CLOUD_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;
const REQUIRED_VARIABLES = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

function readEnv(name) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Reads Cloudinary credentials from the server environment on demand.
 *
 * Credentials are intentionally NOT merged into the public `config` object and
 * are never logged. Cloudinary is optional at process start so the catalogue
 * can still run before uploads are configured; upload operations validate the
 * configuration and fail with a clear error when something is missing.
 */
function getCloudinarySettings() {
  const cloudName = readEnv("CLOUDINARY_CLOUD_NAME");
  const apiKey = readEnv("CLOUDINARY_API_KEY");
  const apiSecret = readEnv("CLOUDINARY_API_SECRET");
  const missing = [];

  if (!cloudName) missing.push("CLOUDINARY_CLOUD_NAME");
  if (!apiKey) missing.push("CLOUDINARY_API_KEY");
  if (!apiSecret) missing.push("CLOUDINARY_API_SECRET");

  const errors = [];
  if (cloudName && !CLOUD_NAME_PATTERN.test(cloudName)) {
    errors.push("CLOUDINARY_CLOUD_NAME contains invalid characters.");
  }
  if (apiKey && !/^[A-Za-z0-9_-]+$/.test(apiKey)) {
    errors.push("CLOUDINARY_API_KEY contains invalid characters.");
  }

  return {
    configured: missing.length === 0 && errors.length === 0,
    cloudName,
    apiKey,
    apiSecret,
    missing,
    errors,
  };
}

function missingCloudinaryMessage(settings) {
  if (settings.errors.length > 0) {
    return `Cloudinary image uploads are misconfigured: ${settings.errors.join(" ")}`;
  }
  return `Cloudinary image uploads are not configured on the server. Add ${settings.missing.join(", ")} to Server/.env.`;
}

function assertCloudinaryConfigured() {
  const settings = getCloudinarySettings();
  if (!settings.configured) {
    throw new AppError(missingCloudinaryMessage(settings), 503, {
      expose: true,
    });
  }
  return settings;
}

let configuredFingerprint = "";

/**
 * Returns the shared Cloudinary v2 client configured with the current
 * environment credentials. Reconfigures only when the credentials change so
 * tests can swap environments safely.
 */
function getCloudinaryClient() {
  const settings = assertCloudinaryConfigured();
  const secretFingerprint = crypto
    .createHash("sha256")
    .update(settings.apiSecret)
    .digest("hex");
  const fingerprint = `${settings.cloudName}:${settings.apiKey}:${secretFingerprint}`;

  if (configuredFingerprint !== fingerprint) {
    cloudinary.config({
      cloud_name: settings.cloudName,
      api_key: settings.apiKey,
      api_secret: settings.apiSecret,
      secure: true,
    });
    configuredFingerprint = fingerprint;
  }

  return { cloudinary, settings };
}

/**
 * Reduces an SDK/network error to a short, secret-free reason suitable for
 * logs and the cleanup queue. Raw SDK messages are never persisted or returned.
 */
function safeCloudinaryErrorReason(error) {
  const status = Number(error?.http_code || error?.statusCode || error?.status);
  if (Number.isInteger(status) && status >= 400) {
    return `Cloudinary request failed (HTTP ${status}).`;
  }
  if (error?.code) {
    return `Cloudinary request failed (${String(error.code).slice(0, 40)}).`;
  }
  if (error?.name && error.name !== "Error") {
    return `Cloudinary request failed (${String(error.name).slice(0, 40)}).`;
  }
  return "Cloudinary request failed.";
}

module.exports = {
  REQUIRED_VARIABLES,
  assertCloudinaryConfigured,
  getCloudinaryClient,
  getCloudinarySettings,
  missingCloudinaryMessage,
  safeCloudinaryErrorReason,
};
