const mongoose = require("mongoose");

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function normalizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidObjectIdString(value) {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Converts a display name into a URL-safe lowercase slug.
 * Returns an empty string when no alphanumeric characters remain.
 */
function generateSlug(value) {
  if (typeof value !== "string") return "";

  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180)
    .replace(/-+$/g, "");
}

function isValidSlug(value, maxLength = 180) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    SLUG_PATTERN.test(value)
  );
}

function isValidEmail(value) {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    EMAIL_PATTERN.test(value)
  );
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Images may be absolute http(s) URLs or local placeholder/asset paths that
 * begin with a single slash. Other schemes (javascript:, data:, etc.) are
 * rejected.
 */
function isAllowedImageUrl(value) {
  if (typeof value !== "string") return false;
  const url = value.trim();
  if (!url || url.length > 2048) return false;
  if (/^\/(?!\/)/.test(url)) return true;

  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Case-insensitive match against an allowlist. Returns the canonical value or
 * null when the input is not allowed.
 */
function matchEnum(rawValue, allowedValues) {
  if (typeof rawValue !== "string") return null;
  const candidate = rawValue.trim().toLowerCase();
  if (!candidate) return null;
  return (
    allowedValues.find((value) => value.toLowerCase() === candidate) || null
  );
}

function readQueryParam(query, key) {
  if (!isPlainObject(query) || !hasOwn(query, key)) {
    return { provided: false, value: undefined };
  }
  const raw = query[key];
  if (raw === undefined) {
    return { provided: false, value: undefined };
  }
  if (typeof raw !== "string") {
    return {
      provided: true,
      error: `Query parameter "${key}" must be a single value.`,
    };
  }
  return { provided: true, value: raw.trim() };
}

function parsePaginationQuery(
  query,
  { defaultLimit, maxLimit, defaultPage = 1 },
) {
  const errors = [];
  let page = defaultPage;
  let limit = defaultLimit;

  const rawPage = readQueryParam(query, "page");
  if (rawPage.error) {
    errors.push(rawPage.error);
  } else if (rawPage.provided && rawPage.value !== "") {
    if (!/^\d+$/.test(rawPage.value)) {
      errors.push("page must be a positive integer.");
    } else {
      page = Number(rawPage.value);
      if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000) {
        errors.push("page must be a positive integer.");
      }
    }
  }

  const rawLimit = readQueryParam(query, "limit");
  if (rawLimit.error) {
    errors.push(rawLimit.error);
  } else if (rawLimit.provided && rawLimit.value !== "") {
    if (!/^\d+$/.test(rawLimit.value)) {
      errors.push(`limit must be an integer between 1 and ${maxLimit}.`);
    } else {
      limit = Number(rawLimit.value);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > maxLimit) {
        errors.push(`limit must be an integer between 1 and ${maxLimit}.`);
      }
    }
  }

  return {
    errors,
    value: { page, limit, skip: (page - 1) * limit },
  };
}

function parseBooleanQuery(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return null;
}

function parseNonNegativeNumberQuery(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

function isValidPhoneNumber(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length < 7 || trimmed.length > 20) return false;
  if (!/^\+?[0-9\s().-]+$/.test(trimmed)) return false;
  const digitCount = (trimmed.match(/\d/g) || []).length;
  return digitCount >= 7 && digitCount <= 15;
}

function toObjectId(value) {
  return new mongoose.Types.ObjectId(String(value));
}

module.exports = {
  EMAIL_PATTERN,
  OBJECT_ID_PATTERN,
  SLUG_PATTERN,
  escapeRegex,
  generateSlug,
  hasOwn,
  isAllowedImageUrl,
  isPlainObject,
  isValidEmail,
  isValidObjectIdString,
  isValidPhoneNumber,
  isValidSlug,
  matchEnum,
  normalizeEmail,
  normalizeString,
  parseBooleanQuery,
  parseNonNegativeNumberQuery,
  parsePaginationQuery,
  readQueryParam,
  toObjectId,
};
