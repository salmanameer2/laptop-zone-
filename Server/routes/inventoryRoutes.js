const express = require("express");
const {
  adjustInventory,
  getInventory,
  listInventory,
  setInventory,
} = require("../controllers/inventoryController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { noStore } = require("../middleware/cacheMiddleware");

const router = express.Router();

// Every inventory endpoint is admin-only.
router.use(requireAdminAuth, noStore);

router.get("/", listInventory);
router.get("/:productId", getInventory);
router.patch("/:productId/adjust", adjustInventory);
router.patch("/:productId", setInventory);

module.exports = router;
