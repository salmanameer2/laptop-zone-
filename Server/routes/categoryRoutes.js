const express = require("express");
const {
  createCategory,
  deleteCategory,
  getAdminCategory,
  getPublicCategory,
  listAdminCategories,
  listPublicCategories,
  updateCategory,
} = require("../controllers/categoryController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { noStore } = require("../middleware/cacheMiddleware");

const router = express.Router();

// Static paths must be registered before the "/:slug" parameter route.
router.get("/admin", requireAdminAuth, noStore, listAdminCategories);
router.get("/admin/:id", requireAdminAuth, noStore, getAdminCategory);

// Public catalogue routes.
router.get("/", listPublicCategories);
router.get("/:slug", getPublicCategory);

// Admin write routes.
router.post("/", requireAdminAuth, noStore, createCategory);
router.put("/:id", requireAdminAuth, noStore, updateCategory);
router.delete("/:id", requireAdminAuth, noStore, deleteCategory);

module.exports = router;
