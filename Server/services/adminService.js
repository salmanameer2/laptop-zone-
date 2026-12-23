const Admin = require("../models/Admin");
const { hashPassword } = require("../utils/passwords");
const { normalizeEmail } = require("../validators/authValidators");
const { toSafeAdmin } = require("../utils/serializers");

/**
 * Creates a single admin account. The password is hashed before it reaches
 * MongoDB and is never returned or logged. Duplicate emails are rejected.
 */
async function createAdminAccount({ email, password }) {
  const normalizedEmail = normalizeEmail(email);

  const existingAdmin = await Admin.findOne({ email: normalizedEmail })
    .select("_id")
    .lean();

  if (existingAdmin) {
    return { created: false, reason: "exists" };
  }

  const passwordHash = await hashPassword(password);

  try {
    const admin = await Admin.create({
      email: normalizedEmail,
      passwordHash,
      role: "admin",
    });

    return {
      created: true,
      admin: toSafeAdmin(admin),
    };
  } catch (error) {
    // Handles the race where another process creates the same admin between
    // the lookup above and this insert.
    if (error && error.code === 11000) {
      return { created: false, reason: "exists" };
    }
    throw error;
  }
}

module.exports = { createAdminAccount };
