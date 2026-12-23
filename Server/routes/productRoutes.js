const express = require("express");
const {
  createProduct,
  deleteProduct,
  getAdminProduct,
  getFeaturedProducts,
  getPublicProduct,
  listAdminProducts,
  listPublicProducts,
  updateProduct,
} = require("../controllers/productController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { noStore } = require("../middleware/cacheMiddleware");

const router = express.Router();

// Static paths must be registered before the "/:slug" parameter route.
router.get("/featured", getFeaturedProducts);
router.get("/admin", requireAdminAuth, noStore, listAdminProducts);
router.get("/admin/:id", requireAdminAuth, noStore, getAdminProduct);

// Public catalogue routes.
router.get("/", listPublicProducts);
router.get("/:slug", getPublicProduct);

// Admin write routes.
router.post("/", requireAdminAuth, noStore, createProduct);
router.put("/:id", requireAdminAuth, noStore, updateProduct);
router.delete("/:id", requireAdminAuth, noStore, deleteProduct);

module.exports = router;
