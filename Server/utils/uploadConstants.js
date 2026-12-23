/**
 * Shared limits and folder rules for Cloudinary-backed image uploads.
 * Keeping these in one module ensures the signature endpoint, validators, and
 * documentation stay in sync.
 */

const IMAGE_UPLOAD_KINDS = Object.freeze({
  product: Object.freeze({
    folder: "laptop-zone/products",
    publicIdPrefix: "laptop-zone/products/",
  }),
  category: Object.freeze({
    folder: "laptop-zone/categories",
    publicIdPrefix: "laptop-zone/categories/",
  }),
});

const ALLOWED_IMAGE_FORMATS = Object.freeze([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "gif",
]);

const ALLOWED_IMAGE_EXTENSIONS = Object.freeze([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".gif",
]);

const ALLOWED_IMAGE_MIME_TYPES = Object.freeze({
  "image/jpeg": Object.freeze([".jpg", ".jpeg"]),
  "image/png": Object.freeze([".png"]),
  "image/webp": Object.freeze([".webp"]),
  "image/avif": Object.freeze([".avif"]),
  "image/gif": Object.freeze([".gif"]),
});

// 8 MB per image. Cloudinary's own limits are higher, but catalogue images do
// not need to be larger than this and a lower bound protects upload speed.
const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_FILENAME_LENGTH = 255;

// Cloudinary recommends using signatures promptly; 10 minutes leaves enough
// time for a large image to finish uploading after the signature is issued.
const UPLOAD_SIGNATURE_TTL_SECONDS = 600;

module.exports = {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_FORMATS,
  ALLOWED_IMAGE_MIME_TYPES,
  IMAGE_UPLOAD_KINDS,
  MAX_IMAGE_FILENAME_LENGTH,
  MAX_IMAGE_UPLOAD_BYTES,
  UPLOAD_SIGNATURE_TTL_SECONDS,
};
