const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_BYTES = 72;
const MIN_ADMIN_PASSWORD_LENGTH = 8;

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function isValidEmail(value) {
  return (
    typeof value === "string" &&
    value.length <= MAX_EMAIL_LENGTH &&
    EMAIL_PATTERN.test(value)
  );
}

function passwordByteLength(value) {
  return Buffer.byteLength(value, "utf8");
}

function validateLoginInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      errors: ["Request body must be a JSON object."],
      value: null,
    };
  }

  const errors = [];
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  if (!email) {
    errors.push("Email is required.");
  } else if (!isValidEmail(email)) {
    errors.push("A valid email address is required.");
  }

  if (!password) {
    errors.push("Password is required.");
  } else if (passwordByteLength(password) > MAX_PASSWORD_BYTES) {
    errors.push("Password is too long.");
  }

  return {
    errors,
    value: { email, password },
  };
}

function validateAdminProvisionInput({ email, password } = {}) {
  const errors = [];
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    errors.push("ADMIN_EMAIL is required.");
  } else if (!isValidEmail(normalizedEmail)) {
    errors.push("ADMIN_EMAIL must be a valid email address.");
  }

  if (typeof password !== "string" || password.length === 0) {
    errors.push("ADMIN_PASSWORD is required.");
  } else {
    if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
      errors.push(
        `ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`,
      );
    }
    if (passwordByteLength(password) > MAX_PASSWORD_BYTES) {
      errors.push(
        `ADMIN_PASSWORD must be ${MAX_PASSWORD_BYTES} bytes or fewer (bcrypt limit).`,
      );
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.push("ADMIN_PASSWORD must include at least one letter and one number.");
    }
  }

  return {
    errors,
    value: { email: normalizedEmail, password },
  };
}

module.exports = {
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_BYTES,
  MIN_ADMIN_PASSWORD_LENGTH,
  isValidEmail,
  normalizeEmail,
  passwordByteLength,
  validateAdminProvisionInput,
  validateLoginInput,
};
