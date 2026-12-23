const mongoose = require("mongoose");

/**
 * Durable queue of Cloudinary asset deletions that could not be completed.
 * A task is written only for managed Laptop Zone public IDs after the database
 * change has already succeeded, so it is metadata for a later retry and never
 * exposes credentials or customer data.
 */
const imageCleanupTaskSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: [true, "Cloudinary public ID is required."],
      trim: true,
      maxlength: [200, "Cloudinary public ID must be 200 characters or fewer."],
      unique: true,
    },
    kind: {
      type: String,
      required: true,
      enum: {
        values: ["product", "category"],
        message: "Cleanup task kind must be product or category.",
      },
    },
    url: {
      type: String,
      trim: true,
      maxlength: [2048, "Image URL must be 2048 characters or fewer."],
      default: "",
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [200, "Cleanup reason must be 200 characters or fewer."],
      default: "",
    },
    attempts: {
      type: Number,
      default: 1,
      min: 1,
    },
    lastAttemptAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

imageCleanupTaskSchema.index({ createdAt: 1 });

const ImageCleanupTask =
  mongoose.models.ImageCleanupTask ||
  mongoose.model("ImageCleanupTask", imageCleanupTaskSchema);

module.exports = ImageCleanupTask;
