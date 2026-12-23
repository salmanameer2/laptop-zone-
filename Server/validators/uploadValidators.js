const {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_FORMATS,
  ALLOWED_IMAGE_MIME_TYPES,
  IMAGE_UPLOAD_KINDS,
  MAX_IMAGE_FILENAME_LENGTH,
  MAX_IMAGE_UPLOAD_BYTES,
} = require("../utils/uploadConstants");
const {
  isPlainObject,
  normalizeString,
} = require("./commonValidators");

const MAX_PUBLIC_ID_LENGTH = 200;

function formatSizeLimit(bytes) {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/**
 * Validates the metadata sent with an upload-signature request.
 *
 * The direct upload itself goes straight to Cloudinary, so the server cannot
 * inspect the file bytes. It therefore validates the declared file metadata
 * (name, MIME type, extension, size) before signing, and Cloudinary enforces
 * the signed `allowed_formats`. The frontend runs the same checks for instant
 * feedback, but this server-side validation is authoritative.
 */
function validateUploadSignatureRequest(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const errors = [];
  const value = {};

  const kind = normalizeString(body.kind).toLowerCase();
  if (!kind || !Object.prototype.hasOwnProperty.call(IMAGE_UPLOAD_KINDS, kind)) {
    errors.push("Upload kind must be one of: product, category.");
  } else {
    value.kind = kind;
  }

  const file = body.file;
  if (!isPlainObject(file)) {
    errors.push("Image file details are required.");
  } else {
    const name = normalizeString(file.name);
    if (!name) {
      errors.push("Image file name is required.");
    } else if (name.length > MAX_IMAGE_FILENAME_LENGTH) {
      errors.push(
        `Image file name must be ${MAX_IMAGE_FILENAME_LENGTH} characters or fewer.`,
      );
    } else if (/[\\/]/.test(name) || name.includes("..")) {
      errors.push("Image file name is invalid.");
    }

    const dotIndex = name.lastIndexOf(".");
    const extension =
      dotIndex > 0 ? name.slice(dotIndex).toLowerCase() : "";
    if (name && !ALLOWED_IMAGE_EXTENSIONS.includes(extension)) {
      errors.push(
        `Unsupported image format. Allowed formats: ${ALLOWED_IMAGE_FORMATS.join(", ")}.`,
      );
    }

    const type = normalizeString(file.type).toLowerCase();
    const allowedExtensionsForType = ALLOWED_IMAGE_MIME_TYPES[type];
    if (!type || !allowedExtensionsForType) {
      errors.push(
        `Unsupported image type. Allowed types: ${Object.keys(ALLOWED_IMAGE_MIME_TYPES).join(", ")}.`,
      );
    } else if (extension && !allowedExtensionsForType.includes(extension)) {
      errors.push("Image file type does not match its extension.");
    }

    const size = file.size;
    if (
      typeof size !== "number" ||
      !Number.isFinite(size) ||
      !Number.isInteger(size) ||
      size <= 0
    ) {
      errors.push("Image file size must be a positive whole number of bytes.");
    } else if (size > MAX_IMAGE_UPLOAD_BYTES) {
      errors.push(
        `Image is too large. Maximum size is ${formatSizeLimit(MAX_IMAGE_UPLOAD_BYTES)}.`,
      );
    }

    if (name && type && extension) {
      value.file = { name, type, size, extension };
    }
  }

  return errors.length > 0 ? { errors, value: null } : { errors: [], value };
}

/**
 * Validates the body of the admin-only cleanup endpoint. The public ID is
 * shape-checked here and folder-checked in the service so bundled assets and
 * arbitrary external assets can never be targeted.
 */
function validateImageCleanupRequest(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object."], value: null };
  }

  const publicId = normalizeString(body.publicId);
  if (!publicId) {
    return { errors: ["Cloudinary public ID is required."], value: null };
  }
  if (publicId.length > MAX_PUBLIC_ID_LENGTH) {
    return {
      errors: [
        `Cloudinary public ID must be ${MAX_PUBLIC_ID_LENGTH} characters or fewer.`,
      ],
      value: null,
    };
  }

  return { errors: [], value: { publicId } };
}

module.exports = {
  validateImageCleanupRequest,
  validateUploadSignatureRequest,
};
