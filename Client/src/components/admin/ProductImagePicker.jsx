import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import AdminModal from "./AdminModal";
import {
  isAllowedImageSource,
  localImageLibrary,
} from "../../utils/imageLibrary";
import {
  ALLOWED_IMAGE_FORMATS,
  IMAGE_ACCEPT_ATTRIBUTE,
  MAX_IMAGE_UPLOAD_MB,
  cleanupUploadedImage,
  getImageSourceKind,
  isManagedUploadPublicId,
  uploadImageToCloudinary,
  validateImageFile,
} from "../../services/uploadService";

const PRODUCT_IMAGES = localImageLibrary.filter(
  (image) => image.kind === "product",
);

function fileFingerprint(file) {
  return `${file.name}:${file.size}:${file.lastModified || 0}:${file.type}`;
}

function baseFileName(name = "") {
  const trimmed = String(name).trim();
  const dotIndex = trimmed.lastIndexOf(".");
  return dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;
}

function sourceBadge(image, isPersisted) {
  const kind = getImageSourceKind(image);
  if (kind === "cloudinary") {
    return {
      label: isPersisted ? "Cloudinary" : "Uploaded",
      className: "bg-emerald-600/90 text-white",
    };
  }
  if (kind === "local") {
    return {
      label: "Bundled",
      className: "bg-dark/80 text-white",
    };
  }
  return {
    label: "Image URL",
    className: "bg-white/90 text-ink-700 ring-1 ring-line",
  };
}

/**
 * Product image picker with three ways to add images:
 *   1. Upload image files directly to Cloudinary using server-signed params.
 *   2. Pick bundled local images.
 *   3. Add an http(s) or root-relative image URL.
 *
 * `images` is an array of `{ url, publicId, alt }` objects. The first image is
 * the product's primary image. Uploaded images that are removed before saving
 * are cleaned up through the admin-only cleanup endpoint; images that were
 * already saved are cleaned up by the backend only after a successful update.
 */
export default function ProductImagePicker({
  images,
  onChange,
  maxImages = 12,
  error,
  persistedPublicIds = [],
  onUploadingChange,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState("");
  const [pending, setPending] = useState([]);
  const [uploadErrors, setUploadErrors] = useState([]);
  const [cleanupNotice, setCleanupNotice] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);
  const imagesRef = useRef(images);
  const pendingRef = useRef(pending);
  const uploadCounterRef = useRef(0);
  const uploadingNotifiedRef = useRef(false);
  const onUploadingChangeRef = useRef(onUploadingChange);
  const hintId = useId();

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    onUploadingChangeRef.current = onUploadingChange;
  }, [onUploadingChange]);

  useEffect(() => {
    return () => {
      pendingRef.current.forEach((item) => {
        item.controller?.abort();
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  const persistedSet = new Set(
    Array.isArray(persistedPublicIds)
      ? persistedPublicIds.filter(Boolean)
      : [],
  );
  const isUploading = pending.some((item) => item.status === "uploading");
  const remaining = Math.max(maxImages - images.length - pending.length, 0);

  function updatePending(updater) {
    const next =
      typeof updater === "function" ? updater(pendingRef.current) : updater;
    pendingRef.current = next;
    setPending(next);
    const uploading = next.some((item) => item.status === "uploading");
    if (uploadingNotifiedRef.current !== uploading) {
      uploadingNotifiedRef.current = uploading;
      onUploadingChangeRef.current?.(uploading);
    }
  }

  function applyImages(nextImages) {
    imagesRef.current = nextImages;
    onChange(nextImages);
  }

  function pushUploadError(message) {
    setUploadErrors((current) => {
      if (!message || current.includes(message)) return current;
      return [...current, message];
    });
  }

  function startUpload(item) {
    uploadImageToCloudinary(item.file, {
      kind: "product",
      signal: item.controller.signal,
      onProgress: ({ percent }) => {
        updatePending((current) =>
          current.map((entry) =>
            entry.id === item.id && entry.status === "uploading"
              ? { ...entry, progress: Math.max(entry.progress, percent) }
              : entry,
          ),
        );
      },
    })
      .then((result) => {
        updatePending((current) =>
          current.filter((entry) => entry.id !== item.id),
        );
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);

        const currentImages = imagesRef.current;
        if (currentImages.length >= maxImages) {
          pushUploadError(
            `The image limit of ${maxImages} was reached before "${item.file.name}" finished uploading.`,
          );
          cleanupUploadedImage(result.publicId).catch(() => {});
          return;
        }
        if (
          currentImages.some(
            (image) => image.publicId && image.publicId === result.publicId,
          )
        ) {
          return;
        }

        const nextImage = {
          url: result.url,
          publicId: result.publicId,
          alt: baseFileName(item.file.name),
          fingerprint: item.fingerprint,
        };
        applyImages([...currentImages, nextImage]);
      })
      .catch((uploadError) => {
        if (uploadError?.code === "UPLOAD_ABORTED") return;
        updatePending((current) =>
          current.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  status: "failed",
                  controller: null,
                  error:
                    uploadError?.message ||
                    "The image could not be uploaded. Please try again.",
                }
              : entry,
          ),
        );
      });
  }

  function handleFiles(fileList) {
    if (isUploading) return;
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setUploadErrors([]);
    setCleanupNotice("");

    const currentPending = pendingRef.current;
    const currentImages = imagesRef.current;
    const slots = Math.max(
      maxImages - currentImages.length - currentPending.length,
      0,
    );
    const knownFingerprints = new Set([
      ...currentPending.map((item) => item.fingerprint),
      ...currentImages.map((image) => image.fingerprint).filter(Boolean),
    ]);

    const accepted = [];
    const errors = [];
    let available = slots;

    files.forEach((file) => {
      const validationMessage = validateImageFile(file);
      if (validationMessage) {
        errors.push(`${file.name || "File"}: ${validationMessage}`);
        return;
      }
      if (available <= 0) {
        errors.push(
          `You can add up to ${maxImages} images. Remove an image before adding more.`,
        );
        return;
      }
      const fingerprint = fileFingerprint(file);
      if (knownFingerprints.has(fingerprint)) {
        errors.push(`"${file.name}" is already selected or uploading.`);
        return;
      }
      knownFingerprints.add(fingerprint);
      available -= 1;
      accepted.push({ file, fingerprint });
    });

    if (errors.length > 0) setUploadErrors(errors);
    if (accepted.length === 0) return;

    const newItems = accepted.map(({ file, fingerprint }) => {
      uploadCounterRef.current += 1;
      return {
        id: `${hintId}-product-upload-${uploadCounterRef.current}`,
        file,
        fingerprint,
        previewUrl: URL.createObjectURL(file),
        status: "uploading",
        progress: 0,
        error: "",
        controller: new AbortController(),
      };
    });

    updatePending((current) => [...current, ...newItems]);
    newItems.forEach((item) => startUpload(item));
  }

  function handleFileInput(event) {
    const files = event.target.files;
    handleFiles(files);
    event.target.value = "";
  }

  function cancelPending(item) {
    item.controller?.abort();
    updatePending((current) => current.filter((entry) => entry.id !== item.id));
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  }

  function removePending(item) {
    updatePending((current) => current.filter((entry) => entry.id !== item.id));
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  }

  function retryPending(item) {
    if (isUploading) return;
    const retryItem = {
      ...item,
      status: "uploading",
      progress: 0,
      error: "",
      controller: new AbortController(),
    };
    updatePending((current) =>
      current.map((entry) => (entry.id === item.id ? retryItem : entry)),
    );
    startUpload(retryItem);
  }

  function removeImage(index) {
    if (isUploading) return;
    const image = images[index];
    const next = images.filter((_, itemIndex) => itemIndex !== index);
    applyImages(next);

    if (
      isManagedUploadPublicId(image?.publicId) &&
      !persistedSet.has(image.publicId)
    ) {
      setCleanupNotice("");
      cleanupUploadedImage(image.publicId)
        .then(() => {
          setCleanupNotice("Removed the unsaved upload from Cloudinary.");
        })
        .catch((cleanupError) => {
          setCleanupNotice(
            cleanupError?.message ||
              "The image was removed from the form, but Cloudinary cleanup failed and has been queued for retry.",
          );
        });
    }
  }

  function moveImage(index, direction) {
    if (isUploading) return;
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    applyImages(next);
  }

  function addImage(image) {
    if (isUploading) return;
    const current = imagesRef.current;
    if (current.length >= maxImages) return;
    if (current.some((item) => item.url === image.url)) return;
    applyImages([...current, image]);
  }

  function toggleBundledImage(src) {
    if (isUploading) return;
    const current = imagesRef.current;
    if (current.some((item) => item.url === src)) {
      applyImages(current.filter((item) => item.url !== src));
      return;
    }
    if (current.length >= maxImages) return;
    addImage({ url: src, publicId: "", alt: "" });
  }

  function handleAddUrl(event) {
    event.preventDefault();
    if (isUploading) return;
    const url = urlInput.trim();
    if (!url) {
      setUrlError("Enter an image URL.");
      return;
    }
    if (!isAllowedImageSource(url)) {
      setUrlError(
        "Use an http(s) image URL or a local path starting with /.",
      );
      return;
    }
    if (imagesRef.current.some((image) => image.url === url)) {
      setUrlError("This image is already selected.");
      return;
    }
    if (imagesRef.current.length + pendingRef.current.length >= maxImages) {
      setUrlError(`You can add up to ${maxImages} images.`);
      return;
    }
    addImage({ url, publicId: "", alt: "" });
    setUrlInput("");
    setUrlError("");
  }

  function openPicker() {
    if (isUploading) return;
    setPickerOpen(true);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="field-label mb-0">
          Product images{" "}
          <span className="font-normal text-ink-400">
            ({images.length}/{maxImages})
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || remaining === 0}
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-emerald-600/25 bg-emerald-50 px-3 text-[11.5px] font-bold text-emerald-700 transition-colors hover:border-emerald-600/45 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:pointer-events-none disabled:opacity-45"
          >
            {isUploading ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-3.5" aria-hidden="true" />
            )}
            {isUploading ? "Uploading…" : "Upload images"}
          </button>
          <button
            type="button"
            onClick={openPicker}
            disabled={isUploading}
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-brand/25 bg-brand-light px-3 text-[11.5px] font-bold text-brand transition-colors hover:border-brand/45 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add images
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT_ATTRIBUTE}
        multiple
        onChange={handleFileInput}
        aria-label="Upload product images"
        className="sr-only"
        tabIndex={-1}
      />

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(event) => {
          if (isUploading || remaining === 0) return;
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          if (isUploading || remaining === 0) return;
          handleFiles(event.dataTransfer?.files);
        }}
        disabled={isUploading || remaining === 0}
        aria-describedby={hintId}
        className={`mt-2 flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-60 ${
          isDragging
            ? "border-brand bg-brand-light"
            : error
              ? "border-rose-300 bg-surface/60"
              : "border-ink/15 bg-surface/60 hover:border-brand/40 hover:bg-brand-light/50"
        }`}
      >
        <span className="grid size-9 place-items-center rounded-xl bg-white text-brand shadow-sm">
          {isUploading ? (
            <Loader2 className="size-[17px] animate-spin" aria-hidden="true" />
          ) : (
            <CloudUpload className="size-[17px]" aria-hidden="true" />
          )}
        </span>
        <span className="text-[12.5px] font-bold text-ink">
          {isUploading
            ? "Uploading images to Cloudinary…"
            : remaining === 0
              ? "Image limit reached"
              : "Drag and drop images here, or click to browse"}
        </span>
        <span id={hintId} className="max-w-md text-[11.5px] leading-snug text-ink-500">
          {isUploading
            ? "Wait for the current uploads to finish before adding or saving."
            : remaining === 0
              ? "Remove an image to free a slot."
              : `JPG, PNG, WebP, AVIF or GIF up to ${MAX_IMAGE_UPLOAD_MB} MB each. First image becomes the main thumbnail.`}
        </span>
      </button>

      {uploadErrors.length > 0 && (
        <div
          role="alert"
          className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11.5px] font-medium text-rose-800"
        >
          <div className="flex items-start justify-between gap-2">
            <ul className="min-w-0 space-y-0.5">
              {uploadErrors.map((message) => (
                <li key={message} className="flex items-start gap-1.5">
                  <AlertCircle
                    className="mt-px size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{message}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setUploadErrors([])}
              aria-label="Dismiss upload errors"
              className="grid size-5 shrink-0 place-items-center rounded-md text-rose-600 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {cleanupNotice && (
        <div
          role="status"
          className="mt-2 flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800"
        >
          <span>{cleanupNotice}</span>
          <button
            type="button"
            onClick={() => setCleanupNotice("")}
            aria-label="Dismiss upload notice"
            className="grid size-5 shrink-0 place-items-center rounded-md text-amber-700 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="size-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {images.length === 0 && pending.length === 0 ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-white/70 px-3 py-2.5 text-[11.5px] text-ink-500">
          <ImagePlus className="size-4 shrink-0 text-ink-400" aria-hidden="true" />
          <span>
            No images selected yet. Upload files, choose bundled images, or add
            an image URL.
          </span>
        </div>
      ) : (
        <ul
          className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          aria-label="Selected product images"
        >
          {images.map((image, index) => {
            const badge = sourceBadge(image, persistedSet.has(image.publicId));
            return (
              <li
                key={`${image.url}-${index}`}
                className="group relative overflow-hidden rounded-xl border border-line bg-surface"
              >
                <div className="aspect-[5/4] w-full overflow-hidden">
                  <img
                    src={image.url}
                    alt={image.alt || `Product image ${index + 1}`}
                    className="size-full object-cover"
                    loading="lazy"
                  />
                </div>
                {index === 0 && (
                  <span className="absolute left-2 top-2 rounded-full bg-brand px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-white">
                    Main
                  </span>
                )}
                <span
                  className={`absolute bottom-2 left-2 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide shadow-sm ${badge.className}`}
                >
                  {badge.label}
                </span>
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  disabled={isUploading}
                  aria-label={`Remove image ${index + 1}`}
                  className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-white/95 text-ink-600 shadow-sm transition-colors hover:bg-rose-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:pointer-events-none disabled:opacity-40"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
                <div className="absolute bottom-2 right-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveImage(index, -1)}
                    disabled={isUploading || index === 0}
                    aria-label={`Move image ${index + 1} earlier`}
                    title="Move earlier"
                    className="grid size-6 place-items-center rounded-full bg-white/95 text-ink-600 shadow-sm transition-colors hover:bg-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-35"
                  >
                    <RotateCcw className="size-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveImage(index, 1)}
                    disabled={isUploading || index === images.length - 1}
                    aria-label={`Move image ${index + 1} later`}
                    title="Move later"
                    className="grid size-6 place-items-center rounded-full bg-white/95 text-ink-600 shadow-sm transition-colors hover:bg-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-35"
                  >
                    <RotateCw className="size-3" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}

          {pending.map((item) => (
            <li
              key={item.id}
              className={`relative overflow-hidden rounded-xl border bg-surface ${
                item.status === "failed"
                  ? "border-rose-300"
                  : "border-brand/30"
              }`}
            >
              <div className="relative aspect-[5/4] w-full overflow-hidden">
                <img
                  src={item.previewUrl}
                  alt={`Uploading ${item.file.name}`}
                  className={`size-full object-cover ${
                    item.status === "failed" ? "opacity-45" : "opacity-80"
                  }`}
                />
                {item.status === "uploading" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-dark/45 px-3 text-center text-white">
                    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wide">
                      Uploading {item.progress}%
                    </span>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-white/30"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.progress}
                      aria-label={`Upload progress for ${item.file.name}`}
                    >
                      <div
                        className="h-full rounded-full bg-white transition-[width] duration-200"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <span className="max-w-full truncate text-[9.5px] font-semibold text-white/85">
                      {item.file.name}
                    </span>
                  </div>
                )}
                {item.status === "failed" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-rose-950/55 px-3 text-center text-white">
                    <AlertCircle className="size-5" aria-hidden="true" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wide">
                      Upload failed
                    </span>
                    <span className="max-w-full truncate text-[9.5px] font-semibold text-white/85">
                      {item.file.name}
                    </span>
                  </div>
                )}
              </div>

              {item.status === "failed" && (
                <p
                  role="alert"
                  className="border-t border-rose-100 bg-rose-50 px-2.5 py-1.5 text-[10.5px] font-medium leading-snug text-rose-800"
                >
                  {item.error}
                </p>
              )}

              <div className="flex items-center justify-between gap-1.5 border-t border-line bg-white px-2 py-1.5">
                <span className="flex min-w-0 items-center gap-1 text-[10px] font-bold text-ink-500">
                  {item.status === "failed" ? (
                    <AlertCircle className="size-3 shrink-0 text-rose-500" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-3 shrink-0 text-brand" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {item.status === "failed"
                      ? "Not saved — retry"
                      : `Uploading ${item.progress}%`}
                  </span>
                </span>
                <div className="flex items-center gap-1">
                  {item.status === "failed" && (
                    <button
                      type="button"
                      onClick={() => retryPending(item)}
                      disabled={isUploading}
                      aria-label={`Retry upload for ${item.file.name}`}
                      title="Retry upload"
                      className="inline-flex h-6 items-center gap-1 rounded-md border border-brand/25 bg-brand-light px-1.5 text-[10px] font-bold text-brand transition-colors hover:border-brand/45 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
                    >
                      <RefreshCw className="size-2.5" aria-hidden="true" />
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      item.status === "uploading"
                        ? cancelPending(item)
                        : removePending(item)
                    }
                    aria-label={
                      item.status === "uploading"
                        ? `Cancel upload of ${item.file.name}`
                        : `Discard failed upload of ${item.file.name}`
                    }
                    title={
                      item.status === "uploading"
                        ? "Cancel upload"
                        : "Discard upload"
                    }
                    className="grid size-6 place-items-center rounded-md border border-line bg-white text-ink-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                  >
                    {item.status === "uploading" ? (
                      <X className="size-3" aria-hidden="true" />
                    ) : (
                      <Trash2 className="size-3" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-[11px] font-medium text-danger">
          {error}
        </p>
      ) : (
        <p className="mt-2 text-[11px] leading-snug text-ink-500">
          Uploaded files are stored on Cloudinary; bundled images and URLs stay
          unchanged. Up to {maxImages} images, {ALLOWED_IMAGE_FORMATS.join(", ")}
          {" "}up to {MAX_IMAGE_UPLOAD_MB} MB each. The first image is the main
          thumbnail. Remove an image to change the order.
        </p>
      )}

      <AdminModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Choose product images"
        description={`Pick bundled images or add an image URL. Up to ${maxImages} images allowed; ${remaining} slot${remaining === 1 ? "" : "s"} left.`}
        size="xl"
        footer={
          <button
            type="button"
            onClick={() => setPickerOpen(false)}
            className="inline-flex h-9 items-center justify-center rounded-[10px] bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
          >
            Done ({images.length} selected)
          </button>
        }
      >
        <form
          onSubmit={handleAddUrl}
          noValidate
          className="mb-5 rounded-xl border border-line bg-surface/60 p-3.5"
        >
          <label htmlFor="product-image-url" className="field-label">
            Add image by URL
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                id="product-image-url"
                type="url"
                value={urlInput}
                onChange={(event) => {
                  setUrlInput(event.target.value);
                  if (urlError) setUrlError("");
                }}
                placeholder="https://example.com/image.jpg or /images/products/..."
                aria-invalid={Boolean(urlError)}
                aria-describedby={
                  urlError ? "product-image-url-error" : undefined
                }
                className={`field h-10 pl-9 text-[12px] ${
                  urlError ? "border-danger" : ""
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={remaining === 0 || isUploading}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-brand/25 bg-brand-light px-3.5 text-[11.5px] font-bold text-brand transition-colors hover:border-brand/45 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add URL
            </button>
          </div>
          {urlError ? (
            <p
              id="product-image-url-error"
              role="alert"
              className="mt-1.5 text-[11px] font-medium text-danger"
            >
              {urlError}
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] leading-snug text-ink-500">
              {remaining === 0
                ? "Image limit reached — remove an image to add another."
                : "Paste a direct http(s) image URL or a root-relative path. Use Upload images to upload files to Cloudinary."}
            </p>
          )}
        </form>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {PRODUCT_IMAGES.map((image) => {
            const selected = images.some((item) => item.url === image.src);
            const blocked =
              !selected && (images.length + pending.length >= maxImages || isUploading);

            return (
              <li key={image.id}>
                <button
                  type="button"
                  onClick={() => toggleBundledImage(image.src)}
                  disabled={blocked}
                  aria-pressed={selected}
                  aria-label={`${selected ? "Remove" : "Select"} ${image.label}`}
                  className={`group relative block w-full overflow-hidden rounded-xl border-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 disabled:cursor-not-allowed disabled:opacity-40 ${
                    selected
                      ? "border-brand shadow-[0_8px_20px_-10px_rgba(29,91,240,0.6)]"
                      : "border-transparent hover:border-brand/30"
                  }`}
                >
                  <span className="block aspect-[5/4] overflow-hidden bg-surface">
                    <img
                      src={image.src}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </span>
                  <span className="block truncate bg-white px-2.5 py-2 text-[11px] font-bold text-ink-700">
                    {image.label}
                  </span>
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-brand text-[10px] font-extrabold text-white ring-2 ring-white">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </AdminModal>
    </div>
  );
}
