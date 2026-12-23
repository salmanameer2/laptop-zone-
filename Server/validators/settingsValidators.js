const {
  MAX_OPENING_HOURS,
} = require("../utils/catalogConstants");
const {
  isAllowedImageUrl,
  isPlainObject,
  isValidEmail,
  isValidPhoneNumber,
  normalizeEmail,
  normalizeString,
} = require("./commonValidators");

const SOCIAL_KEYS = ["facebook", "instagram", "youtube", "x"];
const URL_PATTERN = /^https?:\/\/[^\s]+$/i;

function isValidHttpUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (!URL_PATTERN.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function readOptionalString(raw, { label, maxLength, errors, allowEmpty = true }) {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") {
    errors.push(`${label} must be a string.`);
    return "";
  }
  const value = raw.trim();
  if (!value && !allowEmpty) {
    errors.push(`${label} is required.`);
    return "";
  }
  if (value.length > maxLength) {
    errors.push(`${label} must be ${maxLength} characters or fewer.`);
    return "";
  }
  return value;
}

/**
 * Validates a complete business settings payload. Unknown keys (including any
 * attempt to smuggle admin account fields) are ignored by the allowlist.
 */
function validateSettingsUpdate(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const errors = [];
  const value = {};

  value.businessName = readOptionalString(body.businessName, {
    label: "Business name",
    maxLength: 120,
    errors,
    allowEmpty: false,
  });
  if (value.businessName && value.businessName.length < 2) {
    errors.push("Business name must be at least 2 characters.");
  }

  // Owner name and business rating are optional and only included when the
  // client actually sends them, so existing saves are unaffected.
  if (body.ownerName !== undefined && body.ownerName !== null) {
    value.ownerName = readOptionalString(body.ownerName, {
      label: "Owner name",
      maxLength: 120,
      errors,
    });
  }

  if (
    body.rating !== undefined &&
    body.rating !== null &&
    body.rating !== ""
  ) {
    const parsed = Number(body.rating);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 5) {
      errors.push("Rating must be a number between 0 and 5.");
    } else {
      value.rating = Math.round(parsed * 10) / 10;
    }
  }

  value.tagline = readOptionalString(body.tagline, {
    label: "Tagline",
    maxLength: 120,
    errors,
  });
  value.description = readOptionalString(body.description, {
    label: "Description",
    maxLength: 600,
    errors,
  });

  const phone = normalizeString(body.phone);
  if (!phone) {
    errors.push("Contact phone is required.");
  } else if (!isValidPhoneNumber(phone)) {
    errors.push("A valid contact phone number is required.");
  } else {
    value.phone = phone;
  }

  const whatsappRaw = normalizeString(body.whatsapp);
  const whatsapp = whatsappRaw.replace(/[\s+()-]/g, "");
  if (!whatsapp) {
    errors.push("WhatsApp number is required.");
  } else if (!/^\d{10,15}$/.test(whatsapp)) {
    errors.push("WhatsApp number must contain 10 to 15 digits only.");
  } else {
    value.whatsapp = whatsapp;
  }

  const email = normalizeEmail(body.email);
  if (!email) {
    errors.push("Email address is required.");
  } else if (!isValidEmail(email)) {
    errors.push("A valid email address is required.");
  } else {
    value.email = email;
  }

  const addressRaw = isPlainObject(body.address) ? body.address : {};
  value.address = {
    line1: readOptionalString(addressRaw.line1, {
      label: "Address line 1",
      maxLength: 160,
      errors,
      allowEmpty: false,
    }),
    line2: readOptionalString(addressRaw.line2, {
      label: "Address line 2",
      maxLength: 160,
      errors,
    }),
    city: readOptionalString(addressRaw.city, {
      label: "City",
      maxLength: 80,
      errors,
      allowEmpty: false,
    }),
    country: readOptionalString(addressRaw.country, {
      label: "Country",
      maxLength: 80,
      errors,
    }),
  };

  const mapUrl = normalizeString(body.mapUrl);
  if (mapUrl) {
    if (!isAllowedImageUrl(mapUrl) || !/^https?:\/\//i.test(mapUrl)) {
      errors.push("Map URL must be a valid http(s) URL.");
    } else if (mapUrl.length > 500) {
      errors.push("Map URL must be 500 characters or fewer.");
    } else {
      value.mapUrl = mapUrl;
    }
  } else {
    value.mapUrl = "";
  }

  const hoursRaw = body.hours === undefined || body.hours === null ? [] : body.hours;
  value.hours = [];
  if (!Array.isArray(hoursRaw)) {
    errors.push("Opening hours must be an array.");
  } else if (hoursRaw.length > MAX_OPENING_HOURS) {
    errors.push(`At most ${MAX_OPENING_HOURS} opening hour rows are allowed.`);
  } else {
    hoursRaw.forEach((entry, index) => {
      const position = index + 1;
      if (!isPlainObject(entry)) {
        errors.push(`Opening hours row ${position} must be an object.`);
        return;
      }
      const days = readOptionalString(entry.days, {
        label: `Opening hours row ${position} days`,
        maxLength: 60,
        errors,
      });
      const time = readOptionalString(entry.time, {
        label: `Opening hours row ${position} time`,
        maxLength: 80,
        errors,
      });
      if (!days && !time) return;
      if (!days) {
        errors.push(`Opening hours row ${position} requires days.`);
      }
      if (!time) {
        errors.push(`Opening hours row ${position} requires hours.`);
      }
      if (days && time) value.hours.push({ days, time });
    });
  }

  const socialsRaw = isPlainObject(body.socials) ? body.socials : {};
  value.socials = {};
  SOCIAL_KEYS.forEach((key) => {
    const url = normalizeString(socialsRaw[key]);
    if (!url) {
      value.socials[key] = "";
      return;
    }
    if (!isValidHttpUrl(url)) {
      errors.push(
        `Social link for ${key} must be a valid http(s) URL starting with https://.`,
      );
      value.socials[key] = "";
      return;
    }
    value.socials[key] = url;
  });

  const footerRaw = isPlainObject(body.footerInfo) ? body.footerInfo : {};
  value.footerInfo = {
    about: readOptionalString(footerRaw.about, {
      label: "Footer about text",
      maxLength: 400,
      errors,
    }),
    note: readOptionalString(footerRaw.note, {
      label: "Footer note",
      maxLength: 300,
      errors,
    }),
  };

  const siteUrl = normalizeString(body.siteUrl).replace(/\/+$/, "");
  if (siteUrl) {
    if (!isValidHttpUrl(siteUrl) || siteUrl.length > 300) {
      errors.push("Site URL must be a valid http(s) URL.");
    } else {
      value.siteUrl = siteUrl;
    }
  } else {
    value.siteUrl = "";
  }

  return errors.length > 0 ? { errors, value: null } : { errors: [], value };
}

module.exports = {
  validateSettingsUpdate,
};
