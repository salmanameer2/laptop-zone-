import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CloudUpload,
  ImageOff,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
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
  uploadImageToCloudinary,
  validateImageFile,
} from "../../services/uploadService";

const CATEGORY_IMAGES = localImageLibrary.filter(
  (image) => image.kind === "category",
);

/**
 * Single-image field for category banners. Supports direct Cloudinary upload
 * (with progress, retry, replace, remove), the bundled image library, and a
 * manual image URL. Newly uploaded but unsaved assets are cleaned up when
 * replaced/removed before saving; saved assets are cleaned up by the backend
 * after a successful category update.
 */
export default function CategoryImageField({
  image,
  onChange,
  persistedImage = null,
  error,
  onClearError,
  onUploadingChange,
}) {
  const [pending, setPending] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [cleanupNotice, setCleanupNotice] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);
  const pendingRef = useRef(null);
  const uploadCounterRef = useRef(0);
  const uploadingNotifiedRef = useRef(false);
  const onUploadingChangeRef = useRef(onUploadingChange);
  const hintId = useId();

  useEffect(() => {
    onUploadingChangeRef.current = onUploadingChange;
  }, [onUploadingChange]);

  useEffect(() => {
    return () => {
      pendingRef.current?.controller?.abort();
      if (pendingRef.current?.previewUrl) {
        URL.revokeObjectURL(pendingRef.current.previewUrl);
      }
    };
  }, []);

  const isUploading = pending?.status === "uploading";
  const imageUrl = image?.url || "";
  const persistedPublicId = persistedImage?.publicId || "";
  const previewValid = imageUrl ? isAllowedImageSource(imageUrl) : false;
  const imageKind = imageUrl ? getImageSourceKind(image) : "";
  const isNewCloudinary =
    imageKind === "cloudinary" &&
    (!persistedPublicId || persistedPublicId !== image.publicId);

  function notifyUploading(value) {
    if (uploadingNotifiedRef.current !== value) {
      uploadingNotifiedRef.current = value;
      onUploadingChangeRef.current?.(value);
    }
  }

  function applyPending(next) {
    pendingRef.current = next;
    setPending(next);
    notifyUploading(next?.status === "uploading");
  }

  function discardPending() {
    const current = pendingRef.current;
    if (current?.controller) current.controller.abort();
    if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
    applyPending(null);
  }

  function startUpload(item) {
    uploadImageToCloudinary(item.file, {
      kind: "category",
      signal: item.controller.signal,
      onProgress: ({ percent }) => {
        const current = pendingRef.current;
        if (!current || current.id !== item.id || current.status !== "uploading") {
          return;
        }
        const updated = {
          ...current,
          progress: Math.max(current.progress, percent),
        };
        pendingRef.current = updated;
        setPending(updated);
      },
    })
      .then((result) => {
        if (pendingRef.current?.id !== item.id) {
          cleanupUploadedImage(result.publicId).catch(() => {});
          return;
        }
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        applyPending(null);
        setUploadError("");
        setCleanupNotice("");
        onChange({
          url: result.url,
          publicId: result.publicId,
          alt: image?.alt || "",
        });
      })
      .catch((uploadFailure) => {
        if (uploadFailure?.code === "UPLOAD_ABORTED") return;
        const current = pendingRef.current;
        if (!current || current.id !== item.id) return;
        applyPending({
          ...current,
          status: "failed",
          controller: null,
          error:
            uploadFailure?.message ||
            "The image could not be uploaded. Please try again.",
        });
      });
  }

  function handleFiles(fileList) {
    if (isUploading) return;
    const files = Array.from(fileList || []);
    const file = files[0];
    if (!file) return;

    setUploadError("");
    setCleanupNotice("");

    const validationMessage = validateImageFile(file);
    if (validationMessage) {
      setUploadError(
        `${file.name || "File"}: ${validationMessage}`,
      );
      return;
    }

    if (pendingRef.current?.previewUrl) {
      URL.revokeObjectURL(pendingRef.current.previewUrl);
    }

    uploadCounterRef.current += 1;
    const item = {
      id: `${hintId}-category-upload-${uploadCounterRef.current}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: "uploading",
      progress: 0,
      error: "",
      controller: new AbortController(),
    };
    applyPending(item);
    startUpload(item);
  }

  function handleFileInput(event) {
    handleFiles(event.target.files);
    event.target.value = "";
  }

  function retryPending() {
    const current = pendingRef.current;
    if (!current || current.status !== "failed" || isUploading) return;
    const retryItem = {
      ...current,
      status: "uploading",
      progress: 0,
      error: "",
      controller: new AbortController(),
    };
    setUploadError("");
    applyPending(retryItem);
    startUpload(retryItem);
  }

  function clearImage() {
    if (isUploading) return;
    if (pendingRef.current?.status === "failed") discardPending();
    setUploadError("");
    setCleanupNotice("");
    onChange({ url: "", publicId: "", alt: "" });
    onClearError?.();
  }

  function chooseManualChange(nextImage) {
    if (isUploading) return;
    if (pendingRef.current?.status === "failed") discardPending();
    setUploadError("");
    onChange(nextImage);
    onClearError?.();
  }

  function handleUrlChange(value) {
    const trimmed = value.trim();
    const publicId =
      trimmed && trimmed === imageUrl
        ? image?.publicId || ""
        : trimmed && trimmed === persistedImage?.url
          ? persistedPublicId
          : "";
    chooseManualChange({ url: value, publicId, alt: image?.alt || "" });
  }

  function toggleBundled(src) {
    if (imageUrl === src && !pending) {
      chooseManualChange({ url: "", publicId: "", alt: "" });
      return;
    }
    chooseManualChange({ url: src, publicId: "", alt: "" });
  }

  function openFileDialog() {
    if (isUploading) return;
    fileInputRef.current?.click();
  }

  const hasImage = previewValid;
  const hasPending = Boolean(pending);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="field-label mb-0">
          Category image{" "}
          <span className="font-normal text-ink-400">(optional)</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openFileDialog}
            disabled={isUploading}
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-emerald-600/25 bg-emerald-50 px-3 text-[11.5px] font-bold text-emerald-700 transition-colors hover:border-emerald-600/45 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:pointer-events-none disabled:opacity-45"
          >
            {isUploading ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-3.5" aria-hidden="true" />
            )}
            {isUploading
              ? "Uploading…"
              : hasPending || hasImage
                ? "Replace with upload"
                : "Upload image"}
          </button>
          {(hasImage || hasPending || image?.publicId) && !isUploading && (
            <button
              type="button"
              onClick={clearImage}
              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line bg-white px-3 text-[11.5px] font-bold text-ink-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Remove image
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT_ATTRIBUTE}
        onChange={handleFileInput}
        aria-label="Upload category image"
        className="sr-only"
        tabIndex={-1}
      />

      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <div
          onDragOver={(event) => {
            if (isUploading) return;
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            if (isUploading) return;
            handleFiles(event.dataTransfer?.files);
          }}
          className={`relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border bg-surface sm:w-52 ${
            isDragging
              ? "border-brand ring-2 ring-brand/30"
              : error
                ? "border-rose-300"
                : "border-line"
          }`}
        >
          {pending ? (
            <>
              <img
                src={pending.previewUrl}
                alt={`Uploading ${pending.file.name}`}
                className={`size-full object-cover ${
                  pending.status === "failed" ? "opacity-45" : "opacity-80"
                }`}
              />
              {pending.status === "uploading" ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-dark/50 px-3 text-center text-white">
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                  <span className="text-[10px] font-extrabold uppercase tracking-wide">
                    Uploading {pending.progress}%
                  </span>
                  <div
                    className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-white/30"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pending.progress}
                    aria-label="Category image upload progress"
                  >
                    <div
                      className="h-full rounded-full bg-white transition-[width] duration-200"
                      style={{ width: `${pending.progress}%` }}
                    />
                  </div>
                  <span className="max-w-full truncate text-[9.5px] font-semibold text-white/85">
                    {pending.file.name}
                  </span>
                </div>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-rose-950/60 px-2 text-center text-white">
                  <AlertCircle className="size-5" aria-hidden="true" />
                  <span className="text-[10px] font-extrabold uppercase tracking-wide">
                    Upload failed
                  </span>
                  <span className="line-clamp-2 text-[9.5px] font-medium text-white/90">
                    {pending.error}
                  </span>
                </div>
              )}
            </>
          ) : hasImage ? (
            <>
              <img
                key={imageUrl}
                src={imageUrl}
                alt="Selected category preview"
                className="size-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
              <span className="absolute left-2 top-2 rounded-full bg-dark/80 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">
                {imageKind === "cloudinary"
                  ? isNewCloudinary
                    ? "Uploaded"
                    : "Cloudinary"
                  : imageKind === "local"
                    ? "Bundled"
                    : "Image URL"}
              </span>
            </>
          ) : (
            <span className="flex h-full flex-col items-center justify-center gap-1.5 px-3 text-center text-ink-400">
              <ImageOff className="size-5" aria-hidden="true" />
              <span className="text-[10.5px] font-semibold">
                {imageUrl
                  ? "Enter a valid image URL"
                  : "Drag a file here or use Upload image"}
              </span>
            </span>
          )}

          {isDragging && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-brand-light/80 text-brand">
              <span className="flex flex-col items-center gap-1 text-[10.5px] font-extrabold">
                <CloudUpload className="size-5" aria-hidden="true" />
                Drop image to upload
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          {pending?.status === "uploading" && (
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-brand" role="status">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Uploading “{pending.file.name}” to Cloudinary… saving is disabled
              until the upload finishes.
            </p>
          )}

          {pending?.status === "failed" && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11.5px] font-medium text-rose-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    “{pending.file.name}” failed to upload.
                  </p>
                  <p className="mt-0.5 leading-snug">{pending.error}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={retryPending}
                      disabled={isUploading}
                      className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-brand/25 bg-white px-2.5 text-[11px] font-bold text-brand transition-colors hover:bg-brand-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
                    >
                      <RefreshCw className="size-3" aria-hidden="true" />
                      Retry upload
                    </button>
                    <button
                      type="button"
                      onClick={discardPending}
                      className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11px] font-bold text-ink-600 transition-colors hover:border-rose-200 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                    >
                      <X className="size-3" aria-hidden="true" />
                      Discard
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {uploadError && (
            <p
              role="alert"
              className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11.5px] font-medium text-rose-800"
            >
              <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              <span>{uploadError}</span>
            </p>
          )}

          {cleanupNotice && (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800"
            >
              {cleanupNotice}
            </p>
          )}

          <div>
            <label
              htmlFor="category-image-url"
              className="mb-1.5 block text-[11px] font-bold text-ink-600"
            >
              Image URL
            </label>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                id="category-image-url"
                type="url"
                value={imageUrl}
                disabled={isUploading}
                onChange={(event) => handleUrlChange(event.target.value)}
                placeholder="https://example.com/image.jpg or /images/categories/..."
                aria-invalid={Boolean(error)}
                aria-describedby={
                  error ? "category-image-url-error" : hintId
                }
                className={`field h-10 pl-9 text-[12px] disabled:cursor-not-allowed disabled:opacity-60 ${
                  error ? "border-danger" : ""
                }`}
              />
            </div>
            {error && (
              <p
                id="category-image-url-error"
                role="alert"
                className="mt-1.5 text-[11px] font-medium text-danger"
              >
                {error}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {CATEGORY_IMAGES.map((item) => {
              const selected = imageUrl === item.src;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleBundled(item.src)}
                  disabled={isUploading}
                  aria-pressed={selected}
                  aria-label={`${selected ? "Remove" : "Use"} ${item.label}`}
                  title={item.label}
                  className={`overflow-hidden rounded-lg border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 disabled:cursor-not-allowed disabled:opacity-50 ${
                    selected
                      ? "border-brand shadow-[0_6px_16px_-8px_rgba(29,91,240,0.7)]"
                      : "border-transparent opacity-80 hover:border-brand/30 hover:opacity-100"
                  }`}
                >
                  <img
                    src={item.src}
                    alt=""
                    loading="lazy"
                    className="aspect-[5/4] w-full object-cover"
                  />
                </button>
              );
            })}
          </div>

          <p id={hintId} className="text-[11px] leading-snug text-ink-500">
            Upload one {ALLOWED_IMAGE_FORMATS.join("/")} image up to{" "}
            {MAX_IMAGE_UPLOAD_MB} MB to Cloudinary, pick a bundled banner, or
            paste an image URL. Drag and drop works on the preview box. Click a
            selected bundled image again to remove it.
          </p>
        </div>
      </div>
    </div>
  );
}
