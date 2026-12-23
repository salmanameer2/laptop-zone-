const {
  findActiveAdminById,
  verifyAdminToken,
} = require("../services/authService");
const { toSafeAdmin } = require("../utils/serializers");

function sendAuthenticationError(response, message) {
  response.set("WWW-Authenticate", "Bearer");
  return response.status(401).json({
    success: false,
    message,
  });
}

/**
 * Requires a valid "Authorization: Bearer <token>" header and loads the
 * current admin from MongoDB. The safe admin object is attached as req.admin.
 */
async function requireAdminAuth(request, response, next) {
  try {
    const header = request.headers.authorization;

    if (!header) {
      return sendAuthenticationError(response, "Authentication required.");
    }

    if (typeof header !== "string") {
      return sendAuthenticationError(
        response,
        "Invalid authentication token.",
      );
    }

    const match = header.trim().match(/^Bearer\s+(\S+)$/i);
    if (!match) {
      return sendAuthenticationError(
        response,
        "Invalid authentication token.",
      );
    }

    let payload;
    try {
      payload = verifyAdminToken(match[1]);
    } catch (error) {
      if (error && error.name === "TokenExpiredError") {
        return sendAuthenticationError(
          response,
          "Session has expired. Please log in again.",
        );
      }
      return sendAuthenticationError(
        response,
        "Invalid authentication token.",
      );
    }

    if (!payload || typeof payload.sub !== "string") {
      return sendAuthenticationError(
        response,
        "Invalid authentication token.",
      );
    }

    const admin = await findActiveAdminById(payload.sub);
    if (!admin) {
      return sendAuthenticationError(
        response,
        "Authentication failed. Please log in again.",
      );
    }

    request.admin = toSafeAdmin(admin);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { requireAdminAuth };
