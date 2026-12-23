const express = require("express");
const {
  getAdminSettings,
  getPublicSettings,
  updateSettings,
} = require("../controllers/settingsController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { noStore } = require("../middleware/cacheMiddleware");

const router = express.Router();

// Public: public business details only.
router.get("/public", getPublicSettings);

// Admin: read and update the single business settings document.
router.get("/", requireAdminAuth, noStore, getAdminSettings);
router.put("/", requireAdminAuth, noStore, updateSettings);
router.patch("/", requireAdminAuth, noStore, updateSettings);

module.exports = router;
