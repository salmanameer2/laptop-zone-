const express = require("express");
const {
  getCurrentAdmin,
  login,
  logout,
} = require("../controllers/authController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");
const { normalizeEmail } = require("../validators/authValidators");

const router = express.Router();

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many login attempts. Please try again in a few minutes.",
  keyGenerator: (request) => {
    const email = normalizeEmail(request.body?.email) || "unknown";
    return `${request.ip || "unknown"}:${email}`;
  },
});

router.post("/login", loginRateLimiter, login);
router.get("/me", requireAdminAuth, getCurrentAdmin);
router.post("/logout", logout);

module.exports = router;
