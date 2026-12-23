import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FolderTree,
  ImageOff,
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import AdminSearchInput from "../../components/admin/AdminSearchInput";
import AdminSelect from "../../components/admin/AdminSelect";
import AdminModal from "../../components/admin/AdminModal";
import StatusBadge from "../../components/admin/StatusBadge";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import Notice from "../../components/admin/Notice";
import FormField from "../../components/admin/FormField";
import CategoryImageField from "../../components/admin/CategoryImageField";
import { TableWrap, Th, Td } from "../../components/admin/AdminTable";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import EmptyState from "../../components/common/EmptyState";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";
import { slugify } from "../../utils/admin";
import { isAllowedImageSource } from "../../utils/imageLibrary";
import {
  CATEGORY_STATUS_OPTIONS,
  CATEGORY_TYPE_OPTIONS,
} from "../../utils/adminConfig";
import {
  createCategory,
  deleteCategory,
  fetchAdminCategories,
  updateCategory,
} from "../../services/categoryService";
import { notifyAdminDataChanged } from "../../utils/adminEvents";
import {
  cleanupUploadedImage,
  isManagedUploadPublicId,
} from "../../services/uploadService";

const CARD =
  "rounded-2xl border border-line bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)]";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 200;

const TYPE_LABELS = { laptop: "Laptop", accessory: "Accessory" };

const ERROR_MATCHERS = [
  [/^Category name/i, "name"],
  [/slug/i, "slug"],
  [/^Description/i, "description"],
  [/^Type\b/i, "type"],
  [/^Status\b/i, "status"],
  [/image/i, "image"],
];

function mapServerErrors(messages) {
  const fieldErrors = {};
  messages.forEach((message) => {
    const match = ERROR_MATCHERS.find(([pattern]) => pattern.test(message));
    if (!match) return;
    const field = match[1];
    fieldErrors[field] = fieldErrors[field]
      ? `${fieldErrors[field]} ${message}`
      : message;
  });
  return fieldErrors;
}

/* ------------------------------------------------------------ category form */

function CategoryFormModal({ category, categories, onClose, onSubmit }) {
  const isEdit = Boolean(category);
  const [name, setName] = useState(category?.name || "");
  const [slug, setSlug] = useState(category?.slug || "");
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [type, setType] = useState(category?.type || "laptop");
  const [description, setDescription] = useState(category?.description || "");
  const [image, setImage] = useState(() => ({
    url: category?.image?.url || category?.imageUrl || "",
    publicId: category?.image?.publicId || "",
    alt: category?.image?.alt || category?.name || "",
  }));
  const [status, setStatus] = useState(category?.status || "active");
  const [errors, setErrors] = useState({});
  const [serverMessages, setServerMessages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [cleanupNotice, setCleanupNotice] = useState("");

  const persistedImage = category?.image || null;
  const persistedPublicId = persistedImage?.publicId || "";

  function clearError(field) {
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
    if (serverMessages.length > 0) setServerMessages([]);
  }

  function cleanupUnsavedImage(publicId) {
    if (
      !isManagedUploadPublicId(publicId) ||
      !publicId ||
      publicId === persistedPublicId
    ) {
      return;
    }
    cleanupUploadedImage(publicId).catch((cleanupError) => {
      setCleanupNotice(
        cleanupError?.message ||
          "A replaced upload could not be cleaned up yet and has been queued for retry.",
      );
    });
  }

  function applyImage(nextImage) {
    if (image.publicId && image.publicId !== nextImage?.publicId) {
      cleanupUnsavedImage(image.publicId);
    }
    setImage(nextImage);
    setCleanupNotice("");
    clearError("image");
  }

  function handleClose() {
    if (saving || uploadingImage) return;
    if (image.publicId !== persistedPublicId) {
      cleanupUnsavedImage(image.publicId);
    }
    onClose();
  }

  function handleNameChange(value) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
    clearError("name");
  }

  function validate() {
    const next = {};
    const cleanName = name.trim();
    const cleanSlug = slug.trim().toLowerCase();
    const cleanDescription = description.trim();
    const cleanImage = image.url.trim();

    if (!cleanName) next.name = "Category name is required.";
    else if (cleanName.length < 2) next.name = "Use at least 2 characters.";
    else if (cleanName.length > 80) {
      next.name = "Keep the category name under 80 characters.";
    }

    if (cleanSlug) {
      if (cleanSlug.length > MAX_SLUG_LENGTH) {
        next.slug = `Slug must be ${MAX_SLUG_LENGTH} characters or fewer.`;
      } else if (!SLUG_PATTERN.test(cleanSlug)) {
        next.slug = "Use lowercase letters, numbers and single dashes only.";
      } else if (
        categories.some(
          (item) => item.id !== category?.id && item.slug === cleanSlug,
        )
      ) {
        next.slug = "This slug is already used by another category.";
      }
    }

    if (cleanDescription.length > 500) {
      next.description = "Keep the description under 500 characters.";
    }

    if (cleanImage && !isAllowedImageSource(cleanImage)) {
      next.image = "Use an http(s) image URL or a local path starting with /.";
    }

    return next;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    if (uploadingImage) {
      setServerMessages([
        "Wait for the category image upload to finish before saving.",
      ]);
      return;
    }

    setServerMessages([]);
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) {
      const first = Object.keys(next)[0];
      const id =
        first === "image" ? "category-image-url" : `category-${first}`;
      document.getElementById(id)?.focus();
      return;
    }

    const cleanName = name.trim();
    const cleanSlug = slug.trim().toLowerCase();
    const cleanImage = image.url.trim();

    const payload = {
      name: cleanName,
      type,
      description: description.trim(),
      status,
      image: cleanImage
        ? {
            url: cleanImage,
            publicId: image.publicId || "",
            alt: cleanName,
          }
        : { url: "", publicId: "", alt: "" },
    };
    if (cleanSlug) payload.slug = cleanSlug;

    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      const messages =
        Array.isArray(error?.errors) && error.errors.length > 0
          ? error.errors
          : [
              error?.message ||
                "The category could not be saved. Please try again.",
            ];
      setServerMessages(messages);
      setErrors(mapServerErrors(messages));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminModal
      open
      onClose={handleClose}
      title={isEdit ? "Edit Category" : "Add Category"}
      description={
        isEdit
          ? `Update the details for “${category.name}”.`
          : "Group laptops or accessories so customers can browse by need."
      }
      size="lg"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            shape="rounded"
            onClick={handleClose}
            disabled={saving || uploadingImage}
          >
            Cancel
          </Button>
          <button
            type="submit"
            form="category-form"
            disabled={saving || uploadingImage}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-55"
          >
            {(saving || uploadingImage) && (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            )}
            {saving
              ? "Saving…"
              : uploadingImage
                ? "Uploading image…"
                : isEdit
                  ? "Save Changes"
                  : "Add Category"}
          </button>
        </>
      }
    >
      <form
        id="category-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {serverMessages.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12px] font-semibold text-rose-800"
          >
            <ul className="space-y-0.5 font-medium">
              {serverMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        )}

        {cleanupNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11.5px] font-medium text-amber-800"
          >
            <span>{cleanupNotice}</span>
            <button
              type="button"
              onClick={() => setCleanupNotice("")}
              aria-label="Dismiss image notice"
              className="grid size-5 shrink-0 place-items-center rounded-md text-amber-700 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Category name"
            htmlFor="category-name"
            required
            error={errors.name}
          >
            <input
              id="category-name"
              type="text"
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
              placeholder="e.g. Workstation Laptops"
              maxLength={80}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "category-name-error" : undefined}
              className={`field text-[13px] ${errors.name ? "border-danger" : ""}`}
            />
          </FormField>

          <FormField
            label="Slug"
            htmlFor="category-slug"
            optional
            error={errors.slug}
            hint="Used in website URLs. Leave blank to generate it from the name."
          >
            <input
              id="category-slug"
              type="text"
              value={slug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.target.value.toLowerCase());
                clearError("slug");
              }}
              placeholder="e.g. workstation-laptops"
              maxLength={MAX_SLUG_LENGTH}
              aria-invalid={Boolean(errors.slug)}
              aria-describedby={errors.slug ? "category-slug-error" : undefined}
              className={`field font-mono text-[12.5px] ${
                errors.slug ? "border-danger" : ""
              }`}
            />
          </FormField>

          <FormField label="Category type" htmlFor="category-type" required>
            <select
              id="category-type"
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="field cursor-pointer text-[13px]"
            >
              {CATEGORY_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Status" htmlFor="category-status" required>
            <select
              id="category-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="field cursor-pointer text-[13px]"
            >
              {CATEGORY_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField
          label="Description"
          htmlFor="category-description"
          optional
          error={errors.description}
          hint={`Shown in category listings (${description.trim().length}/500).`}
        >
          <textarea
            id="category-description"
            rows={3}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearError("description");
            }}
            placeholder="What kind of products belong in this category?"
            maxLength={500}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "category-description-error" : undefined
            }
            className={`field min-h-[84px] resize-y text-[13px] leading-relaxed ${
              errors.description ? "border-danger" : ""
            }`}
          />
        </FormField>

        <CategoryImageField
          image={image}
          onChange={applyImage}
          persistedImage={persistedImage}
          error={errors.image}
          onClearError={() => clearError("image")}
          onUploadingChange={setUploadingImage}
        />
      </form>
    </AdminModal>
  );
}

/* ---------------------------------------------------------------- page */

/** Category management backed by the admin categories API. */
export default function AdminCategories() {
  usePageTitle("Admin · Categories");

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [tick, setTick] = useState(0);
  const requestRef = useRef(0);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState("");
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active || requestId !== requestRef.current) return null;
        setLoading(true);
        setLoadError(null);
        return fetchAdminCategories();
      })
      .then((list) => {
        if (list === null || !active || requestId !== requestRef.current) {
          return;
        }
        setCategories(list);
      })
      .catch((error) => {
        if (!active || requestId !== requestRef.current) return;
        setCategories([]);
        setLoadError(error);
      })
      .finally(() => {
        if (active && requestId === requestRef.current) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [tick]);

  const refresh = useCallback(() => {
    setTick((value) => value + 1);
  }, []);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return categories.filter((category) => {
      if (typeFilter !== "all" && category.type !== typeFilter) return false;
      if (statusFilter !== "all" && category.status !== statusFilter) {
        return false;
      }
      if (search) {
        const haystack =
          `${category.name} ${category.slug} ${category.description}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });
  }, [categories, query, typeFilter, statusFilter]);

  const search = query.trim().toLowerCase();
  const hasFilters =
    Boolean(search) || typeFilter !== "all" || statusFilter !== "all";
  const laptopCount = categories.filter((c) => c.type === "laptop").length;
  const accessoryCount = categories.filter((c) => c.type === "accessory").length;
  const activeCount = categories.filter((c) => c.status === "active").length;

  function resetFilters() {
    setQuery("");
    setTypeFilter("all");
    setStatusFilter("all");
  }

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(category) {
    setEditing(category);
    setFormOpen(true);
  }

  async function handleSave(payload) {
    const saved = editing
      ? await updateCategory(editing.id, payload)
      : await createCategory(payload);

    setNotice({
      tone: "success",
      message: editing
        ? `"${saved?.name || payload.name}" was updated.`
        : `"${saved?.name || payload.name}" was added to categories.`,
    });
    setFormOpen(false);
    setEditing(null);
    notifyAdminDataChanged();
    refresh();
    return saved;
  }

  async function handleToggle(category) {
    if (togglingId) return;
    const nextStatus = category.status === "active" ? "inactive" : "active";
    setTogglingId(category.id);
    try {
      await updateCategory(category.id, { status: nextStatus });
      setNotice({
        tone: "success",
        message: `"${category.name}" is now ${
          nextStatus === "active" ? "active" : "inactive"
        }.`,
      });
      notifyAdminDataChanged();
      refresh();
    } catch (error) {
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The category status could not be updated. Please try again.",
      });
    } finally {
      setTogglingId("");
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    if (pendingDelete.productCount > 0) return;

    setDeleting(true);
    try {
      await deleteCategory(pendingDelete.id);
      setNotice({
        tone: "success",
        message: `"${pendingDelete.name}" was deleted.`,
      });
      setPendingDelete(null);
      notifyAdminDataChanged();
      refresh();
    } catch (error) {
      setPendingDelete(null);
      setNotice({
        tone: "error",
        message:
          error?.isConflict
            ? error.message ||
              "This category still has products assigned to it. Reassign or delete those products first."
            : error?.message ||
              "The category could not be deleted. Please try again.",
      });
      if (error?.isConflict) refresh();
    } finally {
      setDeleting(false);
    }
  }

  const usedByPending = pendingDelete?.productCount || 0;

  return (
    <>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Categories"
        description="Organise laptops and accessories into clear groups. Active categories are available on the public website; inactive categories stay hidden from customers."
        actions={
          <Button variant="blue" shape="rounded" size="md" onClick={openAdd}>
            <Plus className="size-4" aria-hidden="true" />
            Add Category
          </Button>
        }
      />

      {notice && (
        <Notice
          tone={notice.tone}
          onDismiss={() => setNotice(null)}
          className="mb-4"
        >
          {notice.message}
        </Notice>
      )}

      {/* Summary + filters */}
      <section className={`${CARD} mb-4 p-4`} aria-label="Category filters">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <AdminSearchInput
            id="category-search"
            value={query}
            onChange={setQuery}
            placeholder="Search categories…"
            ariaLabel="Search categories"
            className="w-full lg:max-w-xs"
          />
          <div className="grid flex-1 grid-cols-2 gap-2.5 sm:max-w-md">
            <AdminSelect
              ariaLabel="Filter by category type"
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: "all", label: "All types" },
                ...CATEGORY_TYPE_OPTIONS,
              ]}
            />
            <AdminSelect
              ariaLabel="Filter by category status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "All statuses" },
                ...CATEGORY_STATUS_OPTIONS,
              ]}
            />
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-line px-3.5 text-[11.5px] font-bold text-ink-600 transition-colors hover:border-brand/30 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3 text-[11.5px] font-medium text-ink-500">
          {loading ? (
            <span role="status">Loading categories…</span>
          ) : (
            <>
              <span>
                <span className="font-extrabold text-ink">
                  {categories.length}
                </span>{" "}
                total categories
              </span>
              <span>
                <span className="font-extrabold text-ink">{laptopCount}</span>{" "}
                laptop ·{" "}
                <span className="font-extrabold text-ink">
                  {accessoryCount}
                </span>{" "}
                accessory
              </span>
              <span>
                <span className="font-extrabold text-emerald-600">
                  {activeCount}
                </span>{" "}
                active ·{" "}
                <span className="font-extrabold text-ink-600">
                  {categories.length - activeCount}
                </span>{" "}
                inactive
              </span>
              {hasFilters && !loadError && (
                <span>
                  Showing{" "}
                  <span className="font-extrabold text-ink">
                    {filtered.length}
                  </span>{" "}
                  match{filtered.length === 1 ? "" : "es"}
                </span>
              )}
            </>
          )}
        </div>
      </section>

      {loading ? (
        <AdminLoadingBlock label="Loading categories" rows={5} />
      ) : loadError ? (
        <AdminErrorPanel
          title="Couldn't load categories"
          message={loadError.message}
          isServerUnavailable={Boolean(loadError.isServerUnavailable)}
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <div className={CARD}>
          <EmptyState
            icon={FolderTree}
            title={
              categories.length === 0
                ? "No categories yet"
                : "No categories match your filters"
            }
            description={
              categories.length === 0
                ? "Create your first category to start grouping products."
                : "Try a different search or reset the filters."
            }
            headingLevel="h2"
            headingClassName="text-[15px]"
            action={
              categories.length === 0 ? (
                <Button variant="blue" shape="rounded" size="sm" onClick={openAdd}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add Category
                </Button>
              ) : (
                <Button
                  variant="outline"
                  shape="rounded"
                  size="sm"
                  onClick={resetFilters}
                >
                  Clear all filters
                </Button>
              )
            }
            className="border-0 bg-transparent"
          />
        </div>
      ) : (
        <>
          <p className="mb-2 text-[11px] text-ink-400 lg:hidden">
            Swipe the table sideways to see every column.
          </p>
          <TableWrap minWidthClass="min-w-[940px]">
            <thead>
              <tr>
                <Th>Category</Th>
                <Th>Slug</Th>
                <Th>Type</Th>
                <Th>Products</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child_td]:border-b-0">
              {filtered.map((category) => {
                const isActive = category.status === "active";
                const toggling = togglingId === category.id;
                return (
                  <tr
                    key={category.id}
                    className="transition-colors hover:bg-surface/60"
                  >
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="size-12 shrink-0 overflow-hidden rounded-[10px] border border-line bg-surface">
                          {category.imageUrl ? (
                            <img
                              src={category.imageUrl}
                              alt=""
                              loading="lazy"
                              onError={(event) => {
                                event.currentTarget.onerror = null;
                                event.currentTarget.src = "/images/hero-laptop.jpg";
                              }}
                              className="size-full object-cover"
                            />
                          ) : (
                            <span className="grid h-full place-items-center text-ink-400">
                              <ImageOff className="size-4" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 max-w-[290px]">
                          <p className="truncate text-[12.5px] font-bold text-ink">
                            {category.name}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-500">
                            {category.description || "No description"}
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <span className="font-mono text-[11.5px] font-semibold text-ink-600">
                        {category.slug}
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {TYPE_LABELS[category.type] || category.type}
                    </Td>
                    <Td>
                      <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-surface px-2.5 py-1 text-[11.5px] font-extrabold text-ink ring-1 ring-line">
                        {category.productCount}
                      </span>
                    </Td>
                    <Td>
                      <StatusBadge kind="category" value={category.status} />
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggle(category)}
                          disabled={Boolean(togglingId)}
                          aria-label={`${isActive ? "Deactivate" : "Activate"} ${category.name}`}
                          title={
                            isActive
                              ? "Deactivate category"
                              : "Activate category"
                          }
                          className={`grid size-8 place-items-center rounded-lg border bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-50 ${
                            isActive
                              ? "border-line text-ink-600 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600"
                              : "border-line text-ink-600 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-600"
                          }`}
                        >
                          {toggling ? (
                            <Loader2
                              className="size-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Power className="size-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(category)}
                          aria-label={`Edit ${category.name}`}
                          title="Edit category"
                          className="grid size-8 place-items-center rounded-lg border border-line bg-white text-ink-600 transition-colors hover:border-brand/35 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(category)}
                          aria-label={`Delete ${category.name}`}
                          title="Delete category"
                          className="grid size-8 place-items-center rounded-lg border border-line bg-white text-ink-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        </>
      )}

      {formOpen && (
        <CategoryFormModal
          key={editing?.id || "new"}
          category={editing}
          categories={categories}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSubmit={handleSave}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        confirmDisabled={usedByPending > 0}
        title="Delete this category?"
        description={
          pendingDelete
            ? usedByPending > 0
              ? `"${pendingDelete.name}" cannot be deleted because ${usedByPending} product${
                  usedByPending === 1 ? " is" : "s are"
                } still assigned to it. Reassign or delete those products first.`
              : `"${pendingDelete.name}" will be permanently removed. No products are assigned to this category.`
            : ""
        }
        confirmLabel={
          usedByPending > 0 ? "Category in use" : "Delete category"
        }
      />
    </>
  );
}
