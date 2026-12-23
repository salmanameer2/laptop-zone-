const AppError = require("./AppError");

/**
 * Converts a MongoDB duplicate-key error (code 11000) into a safe AppError
 * with a field-specific message. Returns null for unrelated errors.
 */
function mapDuplicateKeyError(error, fieldMessages, fallbackMessage) {
  if (!error || error.code !== 11000) return null;

  const keyValue =
    error.keyValue && typeof error.keyValue === "object" ? error.keyValue : {};
  const keys = new Set([
    ...Object.keys(keyValue),
    ...Object.keys(error.keyPattern || {}),
  ]);

  for (const key of keys) {
    if (fieldMessages[key]) {
      return new AppError(fieldMessages[key], 409);
    }
  }

  return new AppError(
    fallbackMessage || "A record with those details already exists.",
    409,
  );
}

module.exports = { mapDuplicateKeyError };
