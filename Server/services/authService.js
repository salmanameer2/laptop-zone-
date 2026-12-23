const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { config } = require("../config/env");
const Admin = require("../models/Admin");
const AppError = require("../utils/AppError");
const { verifyPassword } = require("../utils/passwords");

const TOKEN_ISSUER = "laptop-zone-api";
const TOKEN_AUDIENCE = "laptop-zone-admin";

// A valid bcrypt hash used only to equalise timing when an account is missing.
// It is not tied to a real account or a known password.
const DUMMY_PASSWORD_HASH =
  "$2b$12$iho1JOMqEwZdDjDK.v4R8OMQavfSU7nXO5vDxAerXfl67soAAdbOO";

/**
 * Looks up an admin by email and verifies the password.
 * Returns null for unknown, inactive, or invalid accounts so callers can
 * respond with the same generic error in every case.
 */
async function authenticateAdmin(email, password) {
  const admin = await Admin.findOne({ email }).select("+passwordHash").lean();

  if (!admin) {
    await verifyPassword(password, DUMMY_PASSWORD_HASH);
    return null;
  }

  const passwordMatches = await verifyPassword(password, admin.passwordHash);

  if (!passwordMatches || admin.isActive === false) {
    return null;
  }

  return admin;
}

async function findActiveAdminById(adminId) {
  if (!mongoose.Types.ObjectId.isValid(adminId)) {
    return null;
  }

  return Admin.findOne({ _id: adminId, isActive: true })
    .select("name email role")
    .lean();
}

function issueAdminToken(admin) {
  if (!config.jwtSecret) {
    throw new AppError("Authentication is not configured.", 500);
  }

  return jwt.sign(
    { role: admin.role || "admin" },
    config.jwtSecret,
    {
      algorithm: "HS256",
      expiresIn: config.jwtExpiresIn,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      subject: String(admin._id),
    },
  );
}

function verifyAdminToken(token) {
  return jwt.verify(token, config.jwtSecret, {
    algorithms: ["HS256"],
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

module.exports = {
  authenticateAdmin,
  findActiveAdminById,
  issueAdminToken,
  verifyAdminToken,
};
