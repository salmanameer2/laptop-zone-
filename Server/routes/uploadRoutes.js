const express = require("express");
const {
  cleanupUploaded,
  createUploadSignature,
} = require("../controllers/uploadController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { noStore } = require("../middleware/cacheMiddleware");

const router = express.Router();

// Every upload endpoint is admin-only and must never be cached.
router.use(requireAdminAuth, noStore);

router.post("/signature", createUploadSignature);
router.post("/cleanup", cleanupUploaded);

module.exports = router;
