const crypto = require("crypto");
const Product = require("../models/Product");
const Category = require("../models/Category");
const ImageCleanupTask = require("../models/ImageCleanupTask");
const AppError = require("../utils/AppError");
const {
  ALLOWED_IMAGE_FORMATS,
  IMAGE_UPLOAD_KINDS,
  MAX_IMAGE_UPLOAD_BYTES,
  UPLOAD_SIGNATURE_TTL_SECONDS,
} = require("../utils/uploadConstants");
const {
  getCloudinaryClient,
  getCloudinarySettings,
  missingCloudinaryMessage,
  safeCloudinaryErrorReason,
} = require("../config/cloudinary");

const MANAGED_PUBLIC_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Returns `{ kind, publicId, folder }` only for public IDs that live inside
 * one of the Laptop Zone upload folders. Bundled paths and arbitrary external
 * assets return null and are never sent to Cloudinary's destroy API.
 */
function parseManagedPublicId(publicId) {
  if (typeof publicId !== "string") return null;
  const trimmed = publicId.trim();
  if (!trimmed || trimmed.length > 200) return null;

  for (const [kind, rule] of Object.entries(IMAGE_UPLOAD_KINDS)) {
    if (!trimmed.startsWith(rule.publicIdPrefix)) continue;
    const remainder = trimmed.slice(rule.publicIdPrefix.length);
    if (!MANAGED_PUBLIC_ID_PATTERN.test(remainder)) return null;
    return { kind, publicId: trimmed, folder: rule.folder };
  }

  return null;
}

function isManagedPublicId(publicId) {
  return Boolean(parseManagedPublicId(publicId));
}

/**
 * Generates signed direct-upload parameters for an authenticated admin.
 * The folder, public ID, timestamp, and allowed formats are all chosen and
 * signed on the server; the browser cannot supply its own folder or public ID.
 * The API secret never leaves this function.
 */
function createImageUploadSignature({ kind }) {
  const { cloudinary, settings } = getCloudinaryClient();
  const rule = IMAGE_UPLOAD_KINDS[kind];
  if (!rule) {
    throw new AppError(
      "Upload kind must be one of: product, category.",
      400,
    );
  }

  const publicId = `${rule.folder}/${crypto.randomUUID()}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats = ALLOWED_IMAGE_FORMATS.join(",");
  const paramsToSign = {
    public_id: publicId,
    timestamp,
    allowed_formats: allowedFormats,
  };
  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    settings.apiSecret,
  );

  return {
    cloudName: settings.cloudName,
    apiKey: settings.apiKey,
    timestamp,
    signature,
    publicId,
    folder: rule.folder,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(settings.cloudName)}/image/upload`,
    uploadParams: paramsToSign,
    allowedFormats: [...ALLOWED_IMAGE_FORMATS],
    maxFileSizeBytes: MAX_IMAGE_UPLOAD_BYTES,
    expiresInSeconds: UPLOAD_SIGNATURE_TTL_SECONDS,
  };
}

async function isImageReferenced(publicId) {
  const [productRef, categoryRef] = await Promise.all([
    Product.exists({ "images.publicId": publicId }),
    Category.exists({ "image.publicId": publicId }),
  ]);
  return Boolean(productRef || categoryRef);
}

async function recordCleanupTask(parsed, { url = "", reason = "" } = {}) {
  try {
    await ImageCleanupTask.updateOne(
      { publicId: parsed.publicId },
      {
        $set: {
          kind: parsed.kind,
          url: typeof url === "string" ? url.slice(0, 2048) : "",
          reason: String(reason || "Cleanup failed.").slice(0, 200),
          lastAttemptAt: new Date(),
        },
        $setOnInsert: { publicId: parsed.publicId },
        $inc: { attempts: 1 },
      },
      { upsert: true },
    );
  } catch {
    console.error(
      `[cloudinary] Could not record cleanup task for "${parsed.publicId}".`,
    );
  }
}

async function removeCleanupTask(publicId) {
  try {
    await ImageCleanupTask.deleteOne({ publicId });
  } catch {
    // A stale completed task is harmless and will be removed on a later retry.
  }
}

async function destroyWithCloudinary(publicId) {
  const { cloudinary } = getCloudinaryClient();
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });
  return result?.result;
}

/**
 * Best-effort cleanup that never throws. Used after a product/category write
 * has already been committed to MongoDB.
 *
 * Order of checks:
 *   1. Only managed Laptop Zone public IDs are eligible.
 *   2. The asset must not still be referenced by any Product or Category.
 *   3. Cloudinary must be configured.
 *   4. Only then is the remote asset destroyed.
 *
 * Failures are logged without secrets and queued in ImageCleanupTask so the
 * retry script can finish the deletion later.
 */
async function cleanupManagedImage(publicId, { url = "" } = {}) {
  const parsed = parseManagedPublicId(publicId);
  if (!parsed) {
    return { status: "skipped", reason: "not_managed" };
  }

  try {
    if (await isImageReferenced(parsed.publicId)) {
      return { status: "skipped", reason: "still_referenced" };
    }
  } catch {
    console.error(
      `[cloudinary] Cleanup deferred for "${parsed.publicId}": could not verify references.`,
    );
    await recordCleanupTask(parsed, {
      url,
      reason: "Reference check failed.",
    });
    return { status: "queued", reason: "reference_check_failed" };
  }

  const settings = getCloudinarySettings();
  if (!settings.configured) {
    console.error(
      `[cloudinary] Cleanup deferred for "${parsed.publicId}": Cloudinary is not configured.`,
    );
    await recordCleanupTask(parsed, {
      url,
      reason: missingCloudinaryMessage(settings).slice(0, 200),
    });
    return { status: "queued", reason: "not_configured" };
  }

  try {
    const outcome = await destroyWithCloudinary(parsed.publicId);
    if (outcome === "ok" || outcome === "not found") {
      await removeCleanupTask(parsed.publicId);
      return { status: "deleted", alreadyMissing: outcome === "not found" };
    }

    const reason = "Unexpected Cloudinary destroy response.";
    console.error(
      `[cloudinary] Cleanup failed for "${parsed.publicId}": ${reason}`,
    );
    await recordCleanupTask(parsed, { url, reason });
    return { status: "queued", reason: "unexpected_response" };
  } catch (error) {
    const reason = safeCloudinaryErrorReason(error);
    console.error(
      `[cloudinary] Cleanup failed for "${parsed.publicId}": ${reason}`,
    );
    await recordCleanupTask(parsed, { url, reason });
    return { status: "queued", reason };
  }
}

/**
 * Cleans up managed Cloudinary images that were present in `previousImages`
 * but are absent from `nextImages`. Call only AFTER the database write that
 * removed/replaced the images has succeeded.
 */
async function cleanupRemovedImages(previousImages, nextImages, { kind } = {}) {
  const previous = Array.isArray(previousImages) ? previousImages : [];
  const next = Array.isArray(nextImages) ? nextImages : [];
  const nextPublicIds = new Set(
    next
      .map((image) => (typeof image?.publicId === "string" ? image.publicId.trim() : ""))
      .filter(Boolean),
  );
  const seen = new Set();

  for (const image of previous) {
    const publicId =
      typeof image?.publicId === "string" ? image.publicId.trim() : "";
    if (!publicId || nextPublicIds.has(publicId) || seen.has(publicId)) continue;
    seen.add(publicId);

    const parsed = parseManagedPublicId(publicId);
    if (!parsed) continue;
    if (kind && parsed.kind !== kind) continue;

    try {
      await cleanupManagedImage(publicId, { url: image.url || "" });
    } catch {
      // cleanupManagedImage already records failures; never fail the DB write.
    }
  }
}

/**
 * Admin-only cleanup for an uploaded asset that is not (or no longer) saved
 * on a product or category. Rejects anything outside the managed folders,
 * refuses assets still referenced by the database, and queues failures.
 */
async function cleanupUploadedImage(publicId) {
  const parsed = parseManagedPublicId(publicId);
  if (!parsed) {
    throw new AppError(
      "Only images uploaded to Laptop Zone Cloudinary folders can be cleaned up.",
      400,
    );
  }

  if (await isImageReferenced(parsed.publicId)) {
    throw new AppError(
      "This image is still in use and cannot be removed.",
      409,
    );
  }

  const settings = getCloudinarySettings();
  if (!settings.configured) {
    await recordCleanupTask(parsed, {
      reason: missingCloudinaryMessage(settings).slice(0, 200),
    });
    throw new AppError(missingCloudinaryMessage(settings), 503, {
      expose: true,
    });
  }

  try {
    const outcome = await destroyWithCloudinary(parsed.publicId);
    if (outcome === "ok" || outcome === "not found") {
      await removeCleanupTask(parsed.publicId);
      return {
        publicId: parsed.publicId,
        kind: parsed.kind,
        removed: true,
        alreadyMissing: outcome === "not found",
      };
    }
  } catch (error) {
    const reason = safeCloudinaryErrorReason(error);
    await recordCleanupTask(parsed, { reason });
    console.error(
      `[cloudinary] Cleanup failed for "${parsed.publicId}": ${reason}`,
    );
    throw new AppError(
      "The image could not be removed from Cloudinary right now. Cleanup has been queued for retry.",
      502,
      { expose: true },
    );
  }

  await recordCleanupTask(parsed, {
    reason: "Unexpected Cloudinary destroy response.",
  });
  throw new AppError(
    "The image could not be removed from Cloudinary right now. Cleanup has been queued for retry.",
    502,
    { expose: true },
  );
}

/**
 * Processes queued cleanup tasks. Used by `npm run images:retry-cleanup`.
 * Re-checks references immediately before every destroy call.
 */
async function retryPendingImageCleanups({ limit = 50 } = {}) {
  const { cloudinary } = getCloudinaryClient();
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const tasks = await ImageCleanupTask.find({})
    .sort({ createdAt: 1 })
    .limit(safeLimit)
    .lean();

  const summary = { processed: 0, deleted: 0, skipped: 0, failed: 0 };

  for (const task of tasks) {
    summary.processed += 1;
    const parsed = parseManagedPublicId(task.publicId);
    if (!parsed || parsed.kind !== task.kind) {
      await ImageCleanupTask.deleteOne({ _id: task._id });
      summary.skipped += 1;
      continue;
    }

    try {
      if (await isImageReferenced(parsed.publicId)) {
        summary.skipped += 1;
        continue;
      }

      const result = await cloudinary.uploader.destroy(parsed.publicId, {
        resource_type: "image",
        invalidate: true,
      });
      const outcome = result?.result;
      if (outcome === "ok" || outcome === "not found") {
        await ImageCleanupTask.deleteOne({ _id: task._id });
        summary.deleted += 1;
      } else {
        await ImageCleanupTask.updateOne(
          { _id: task._id },
          {
            $inc: { attempts: 1 },
            $set: {
              lastAttemptAt: new Date(),
              reason: "Unexpected Cloudinary destroy response.",
            },
          },
        );
        summary.failed += 1;
      }
    } catch (error) {
      await ImageCleanupTask.updateOne(
        { _id: task._id },
        {
          $inc: { attempts: 1 },
          $set: {
            lastAttemptAt: new Date(),
            reason: safeCloudinaryErrorReason(error),
          },
        },
      );
      summary.failed += 1;
    }
  }

  return summary;
}

module.exports = {
  cleanupManagedImage,
  cleanupRemovedImages,
  cleanupUploadedImage,
  createImageUploadSignature,
  isImageReferenced,
  isManagedPublicId,
  parseManagedPublicId,
  retryPendingImageCleanups,
};
