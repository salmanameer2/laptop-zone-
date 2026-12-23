const { config } = require("../config/env");
const { connectDB, disconnectDB } = require("../config/db");
const { getCloudinarySettings } = require("../config/cloudinary");
const {
  retryPendingImageCleanups,
} = require("../services/cloudinaryService");

/**
 * Retries queued Cloudinary deletions (for example after a transient network
 * failure or after Cloudinary credentials were added). Safe to run repeatedly;
 * every task is re-checked against Product/Category references first.
 */
async function main() {
  const settings = getCloudinarySettings();
  if (!settings.configured) {
    console.error(
      "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to Server/.env before retrying.",
    );
    process.exitCode = 1;
    return;
  }

  if (!config.mongodbUri) {
    console.error("MONGODB_URI is required to read the image cleanup queue.");
    process.exitCode = 1;
    return;
  }

  await connectDB(config.mongodbUri);
  try {
    const summary = await retryPendingImageCleanups({ limit: 100 });
    console.log(
      `[cloudinary] Cleanup retry finished: ${summary.deleted} deleted, ${summary.skipped} skipped, ${summary.failed} failed (${summary.processed} processed).`,
    );
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error(
    `[cloudinary] Cleanup retry failed: ${error?.name || "Error"}.`,
  );
  process.exitCode = 1;
});
