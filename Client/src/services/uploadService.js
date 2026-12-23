import { apiRequest, createApiError } from "./api";

export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze({
  "image/jpeg": Object.freeze([".jpg", ".jpeg"]),
  "image/png": Object.freeze([".png"]),
  "image/webp": Object.freeze([".webp"]),
  "image/avif": Object.freeze([".avif"]),
  "image/gif": Object.freeze([".gif"]),
});
export const ALLOWED_IMAGE_FORMATS = Object.freeze([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "gif",
]);
export const IMAGE_ACCEPT_ATTRIBUTE = Object.keys(ALLOWED_IMAGE_MIME_TYPES).join(",");
export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_UPLOAD_MB = 8;
export const UPLOAD_TIMEOUT_MS = 60_000;

const MANAGED_PUBLIC_ID_PATTERN =
  /^laptop-zone\/(products|categories)\/[A-Za-z0-9_-]+$/;

function uploadError({ message, status = null, code = "UPLOAD_FAILED" }) {
  const error = createApiError({ message, status, code });
  error.isUploadError = true;
  return error;
}

/**
 * Client-side mirror of the server's upload metadata validation. Gives instant
 * feedback before requesting a signature; the backend repeats these checks.
 */
export function validateImageFile(file) {
  if (!file || typeof file !== "object") {
    return "Choose an image file to upload.";
  }

  const name = typeof file.name === "string" ? file.name.trim() : "";
  if (!name) return "Image file name is required.";
  if (name.length > 255) return "Image file name must be 255 characters or fewer.";
  if (/[\\/]/.test(name) || name.includes("..")) return "Image file name is invalid.";

  const dotIndex = name.lastIndexOf(".");
  const extension = dotIndex > 0 ? name.slice(dotIndex).toLowerCase() : "";
  if (!extension || !ALLOWED_IMAGE_FORMATS.some((format) => extension === `.${format}`)) {
    return `Unsupported image format. Allowed formats: ${ALLOWED_IMAGE_FORMATS.join(", ")}.`;
  }

  const type = typeof file.type === "string" ? file.type.trim().toLowerCase() : "";
  const allowedExtensions = ALLOWED_IMAGE_MIME_TYPES[type];
  if (!allowedExtensions) {
    return `Unsupported image type. Allowed types: ${Object.keys(ALLOWED_IMAGE_MIME_TYPES).join(", ")}.`;
  }
  if (!allowedExtensions.includes(extension)) {
    return "Image file type does not match its extension.";
  }

  if (typeof file.size !== "number" || !Number.isFinite(file.size) || file.size <= 0) {
    return "Image file is empty or unreadable.";
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return `Image is too large. Maximum size is ${MAX_IMAGE_UPLOAD_MB} MB.`;
  }

  return "";
}

export function isManagedUploadPublicId(publicId) {
  return typeof publicId === "string" && MANAGED_PUBLIC_ID_PATTERN.test(publicId);
}

/** Classifies an image for admin badges and cleanup decisions. */
export function getImageSourceKind(image = {}) {
  const url = typeof image.url === "string" ? image.url : "";
  const publicId = typeof image.publicId === "string" ? image.publicId : "";
  if (
    isManagedUploadPublicId(publicId) ||
    /^https?:\/\/res\.cloudinary\.com\//i.test(url)
  ) {
    return "cloudinary";
  }
  if (/^\/(?!\/)/.test(url)) return "local";
  return "external";
}

function normalizeSignature(data) {
  const requiredStrings = ["cloudName", "apiKey", "signature", "publicId", "folder", "uploadUrl"];
  const valid =
    data &&
    typeof data === "object" &&
    requiredStrings.every((key) => typeof data[key] === "string" && data[key].trim()) &&
    Number.isInteger(data.timestamp) &&
    data.uploadParams &&
    typeof data.uploadParams === "object" &&
    typeof data.uploadParams.public_id === "string" &&
    typeof data.uploadParams.allowed_formats === "string" &&
    typeof data.uploadParams.timestamp === "number";

  if (!valid) {
    throw uploadError({
      status: 502,
      code: "INVALID_UPLOAD_SIGNATURE",
      message: "The server returned an invalid upload signature. Please try again.",
    });
  }

  const expectedUploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(data.cloudName)}/image/upload`;
  if (data.uploadUrl !== expectedUploadUrl) {
    throw uploadError({
      status: 502,
      code: "INVALID_UPLOAD_SIGNATURE",
      message: "The server returned an invalid upload destination. Please try again.",
    });
  }
  if (data.publicId !== data.uploadParams.public_id) {
    throw uploadError({
      status: 502,
      code: "INVALID_UPLOAD_SIGNATURE",
      message: "The server returned an invalid upload signature. Please try again.",
    });
  }

  return {
    cloudName: data.cloudName,
    apiKey: data.apiKey,
    timestamp: data.timestamp,
    signature: data.signature,
    publicId: data.publicId,
    folder: data.folder,
    uploadUrl: data.uploadUrl,
    uploadParams: data.uploadParams,
    allowedFormats: Array.isArray(data.allowedFormats)
      ? data.allowedFormats
      : [...ALLOWED_IMAGE_FORMATS],
    maxFileSizeBytes:
      Number.isFinite(data.maxFileSizeBytes) && data.maxFileSizeBytes > 0
        ? Math.min(Number(data.maxFileSizeBytes), MAX_IMAGE_UPLOAD_BYTES)
        : MAX_IMAGE_UPLOAD_BYTES,
  };
}

/**
 * Requests short-lived signed upload parameters from the authenticated API.
 * The bearer token is only sent to the Laptop Zone API, never to Cloudinary.
 */
export async function requestUploadSignature({ kind, file }) {
  const body = await apiRequest({
    url: "/uploads/signature",
    method: "post",
    data: {
      kind,
      file: {
        name: file.name,
        type: file.type,
        size: file.size,
      },
    },
  });
  return normalizeSignature(body?.data);
}

function parseXhrBody(xhr) {
  try {
    return xhr.responseText ? JSON.parse(xhr.responseText) : null;
  } catch {
    return null;
  }
}

function cloudinaryRejectionMessage(status) {
  if (status === 400 || status === 422) {
    return "Cloudinary rejected this image. Check the file format and try again.";
  }
  if (status === 401 || status === 403) {
    return "Cloudinary rejected the upload signature. Please try again.";
  }
  if (status === 413) {
    return "Image is too large for Cloudinary.";
  }
  if (status === 429) {
    return "Cloudinary is receiving too many uploads right now. Please try again shortly.";
  }
  return "Cloudinary could not accept this image right now. Please try again.";
}

function normalizeUploadResult(data, signature, file, kind) {
  const secureUrl = typeof data?.secure_url === "string" ? data.secure_url : "";
  const publicId = typeof data?.public_id === "string" ? data.public_id : "";

  let urlIsValid;
  try {
    const parsed = new URL(secureUrl);
    urlIsValid =
      parsed.protocol === "https:" &&
      parsed.hostname === "res.cloudinary.com" &&
      parsed.pathname.includes(`/${signature.cloudName}/image/upload/`);
  } catch {
    urlIsValid = false;
  }

  if (!urlIsValid || publicId !== signature.publicId) {
    throw uploadError({
      status: 502,
      code: "INVALID_UPLOAD_RESPONSE",
      message: "Cloudinary returned an unexpected image reference. Please try again.",
    });
  }

  return {
    url: secureUrl,
    publicId,
    width: Number.isFinite(Number(data.width)) ? Number(data.width) : null,
    height: Number.isFinite(Number(data.height)) ? Number(data.height) : null,
    format: typeof data.format === "string" ? data.format : "",
    bytes: Number.isFinite(Number(data.bytes)) ? Number(data.bytes) : file.size,
    originalFilename: file.name,
    kind,
    cloudName: signature.cloudName,
  };
}

/**
 * Uploads one validated image file directly to Cloudinary using signed
 * parameters. Uses XMLHttpRequest only for upload progress events; no bearer
 * token or Laptop Zone API header is attached to the Cloudinary request.
 */
export async function uploadImageToCloudinary(file, { kind, onProgress, signal } = {}) {
  const validationMessage = validateImageFile(file);
  if (validationMessage) {
    throw uploadError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: validationMessage,
    });
  }

  if (signal?.aborted) {
    throw uploadError({ code: "UPLOAD_ABORTED", message: "Upload cancelled." });
  }

  const signature = await requestUploadSignature({ kind, file });
  if (file.size > signature.maxFileSizeBytes) {
    throw uploadError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: `Image is too large. Maximum size is ${Math.round(signature.maxFileSizeBytes / (1024 * 1024))} MB.`,
    });
  }

  if (signal?.aborted) {
    throw uploadError({ code: "UPLOAD_ABORTED", message: "Upload cancelled." });
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signature.apiKey);
  formData.append("signature", signature.signature);
  Object.entries(signature.uploadParams).forEach(([key, value]) => {
    formData.append(key, String(value));
  });

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;

    function cleanup() {
      signal?.removeEventListener("abort", handleAbort);
    }

    function fail(error) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    }

    function succeed(result) {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    }

    function handleAbort() {
      try {
        xhr.abort();
      } catch {
        // Ignore abort failures.
      }
      fail(uploadError({ code: "UPLOAD_ABORTED", message: "Upload cancelled." }));
    }

    if (signal?.aborted) {
      handleAbort();
      return;
    }
    signal?.addEventListener("abort", handleAbort, { once: true });

    xhr.open("POST", signature.uploadUrl, true);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader("Accept", "application/json");

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      onProgress?.({
        loaded: event.loaded,
        total: event.total,
        percent: Math.min(99, Math.max(0, Math.round((event.loaded / event.total) * 100))),
      });
    };

    xhr.onload = () => {
      const body = parseXhrBody(xhr);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const result = normalizeUploadResult(body, signature, file, kind);
          onProgress?.({ loaded: file.size, total: file.size, percent: 100 });
          succeed(result);
        } catch (error) {
          fail(error);
        }
        return;
      }

      fail(
        uploadError({
          status: xhr.status || null,
          code: xhr.status === 401 || xhr.status === 403 ? "UPLOAD_SIGNATURE_REJECTED" : "UPLOAD_REJECTED",
          message: cloudinaryRejectionMessage(xhr.status),
        }),
      );
    };

    xhr.onerror = () => {
      fail(
        uploadError({
          code: "UPLOAD_NETWORK",
          message:
            "Unable to reach Cloudinary. Check your internet connection and try again.",
        }),
      );
    };

    xhr.ontimeout = () => {
      fail(
        uploadError({
          code: "UPLOAD_TIMEOUT",
          message: "The image upload timed out. Please check your connection and try again.",
        }),
      );
    };

    xhr.onabort = () => {
      fail(uploadError({ code: "UPLOAD_ABORTED", message: "Upload cancelled." }));
    };

    try {
      xhr.send(formData);
    } catch {
      fail(
        uploadError({
          code: "UPLOAD_FAILED",
          message: "The image upload could not be started. Please try again.",
        }),
      );
    }
  });
}

/**
 * Admin-only cleanup for an uploaded asset that was removed before saving.
 * The backend verifies the public ID is in a managed Laptop Zone folder and is
 * not referenced by any Product or Category before deleting it.
 */
export async function cleanupUploadedImage(publicId) {
  if (!isManagedUploadPublicId(publicId)) {
    return { removed: false, skipped: true };
  }
  const body = await apiRequest({
    url: "/uploads/cleanup",
    method: "post",
    data: { publicId },
  });
  return body?.data || { removed: true };
}
