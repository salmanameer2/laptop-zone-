const { config } = require("../config/env");
const {
  authenticateAdmin,
  issueAdminToken,
} = require("../services/authService");
const { toSafeAdmin } = require("../utils/serializers");
const { validateLoginInput } = require("../validators/authValidators");

async function login(request, response) {
  const { errors, value } = validateLoginInput(request.body);

  if (errors.length > 0) {
    return response.status(400).json({
      success: false,
      message: "Invalid login request.",
      errors,
    });
  }

  const admin = await authenticateAdmin(value.email, value.password);

  if (!admin) {
    return response.status(401).json({
      success: false,
      message: "Invalid email or password.",
    });
  }

  const token = issueAdminToken(admin);

  if (request.rateLimit && typeof request.rateLimit.reset === "function") {
    request.rateLimit.reset();
  }

  return response.status(200).json({
    success: true,
    message: "Login successful.",
    token,
    tokenType: "Bearer",
    expiresIn: config.jwtExpiresIn,
    admin: toSafeAdmin(admin),
  });
}

function getCurrentAdmin(request, response) {
  return response.status(200).json({
    success: true,
    admin: request.admin,
  });
}

/**
 * Bearer tokens are stateless, so the API cannot invalidate a single token.
 * The client must discard its stored token; this endpoint exists so the
 * frontend has a consistent logout call to make during Phase 5.
 */
function logout(_request, response) {
  return response.status(200).json({
    success: true,
    message:
      "Logout successful. Discard the stored bearer token on the client.",
  });
}

module.exports = {
  getCurrentAdmin,
  login,
  logout,
};
