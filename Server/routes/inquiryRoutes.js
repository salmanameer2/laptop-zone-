const express = require("express");
const {
  deleteInquiry,
  getInquiry,
  listInquiries,
  submitInquiry,
  updateInquiryNotes,
  updateInquiryRead,
  updateInquiryStatus,
} = require("../controllers/inquiryController");
const { requireAdminAuth } = require("../middleware/authMiddleware");
const { noStore } = require("../middleware/cacheMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

const inquirySubmitLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  message: "Too many inquiries submitted. Please try again later.",
  keyGenerator: (request) => request.ip || "unknown",
});

// Public: submit an inquiry only.
router.post("/", inquirySubmitLimiter, submitInquiry);

// Admin: view and manage inquiries.
router.get("/", requireAdminAuth, noStore, listInquiries);
router.get("/:id", requireAdminAuth, noStore, getInquiry);
router.patch("/:id/status", requireAdminAuth, noStore, updateInquiryStatus);
router.patch("/:id/read", requireAdminAuth, noStore, updateInquiryRead);
router.patch("/:id/notes", requireAdminAuth, noStore, updateInquiryNotes);
router.delete("/:id", requireAdminAuth, noStore, deleteInquiry);

module.exports = router;
