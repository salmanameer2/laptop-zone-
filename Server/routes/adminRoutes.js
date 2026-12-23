const express = require("express");
const {
  getDashboardSummary,
} = require("../controllers/dashboardController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { noStore } = require("../middleware/cacheMiddleware");

const router = express.Router();

router.use(requireAdminAuth, noStore);
router.get("/dashboard", getDashboardSummary);

module.exports = router;
