import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Image as ImageIcon,
  Info,
  Loader2,
  Package,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import FormField from "../../components/admin/FormField";
import Toggle from "../../components/admin/Toggle";
import ProductImagePicker from "../../components/admin/ProductImagePicker";
import Notice from "../../components/admin/Notice";
import StatusBadge from "../../components/admin/StatusBadge";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import EmptyState from "../../components/common/EmptyState";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";
import { fetchAdminCategories } from "../../services/categoryService";
import { fetchInventoryItem } from "../../services/inventoryService";
import {
  createProduct,
  fetchAdminProduct,
  updateProduct,
} from "../../services/productService";
import { notifyAdminDataChanged } from "../../utils/adminEvents";
import {
  CONDITION_OPTIONS_ADMIN,
  DEFAULT_LOW_STOCK_THRESHOLD,
  EMPTY_PRODUCT_FORM,
  MAX_PRODUCT_IMAGES,
  PRODUCT_STATUS_OPTIONS,
  PRODUCT_TYPE_OPTIONS,
} from "../../utils/adminConfig";
import {
  MAX_PRODUCT_BADGES,
  MAX_PRODUCT_HIGHLIGHTS,
  PRODUCT_BADGES,
  SPEC_GROUPS,
} from "../../utils/constants";

const CARD =
  "rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-6";

const MAX_STOCK = 10000000;
const MAX_ADDITIONAL_SPECS = 30;
const MAX_HIGHLIGHT_LENGTH = 60;
const HIGHLIGHT_SUGGESTIONS = [
  "Core i7",
  "16GB RAM",
  "512GB SSD",
  "Full HD display",
  "Business-class laptop",
];

const SPEC_FIELDS = SPEC_GROUPS.flatMap((group) =>
  group.fields.map((field) => ({ ...field, group: group.group })),
);
const WIDE_SPEC_KEYS = new Set(["display", "connectivity"]);

function toDateTimeLocal(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDateTimeLocal(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

const FIELD_IDS = {
  name: "product-name",
  sku: "product-sku",
  brand: "product-brand",
  categoryId: "product-category",
  condition: "product-condition",
  shortDescription: "product-short",
  description: "product-description",
  processor: "spec-processor",
  ram: "spec-ram",
  storage: "spec-storage",
  graphics: "spec-graphics",
  display: "spec-display",
  operatingSystem: "spec-operatingSystem",
  connectivity: "spec-connectivity",
  battery: "spec-battery",
  price: "product-price",
  salePrice: "product-sale-price",
  saleStartDate: "product-sale-start",
  saleEndDate: "product-sale-end",
  wholesalePrice: "product-wholesale",
  badges: "sec-badges",
  highlights: "sec-highlights",
  initialQuantity: "product-stock",
  lowStockThreshold: "product-threshold",
  additional: "sec-specs",
  images: "sec-images",
  featuredOrder: "product-featured-order",
};

const FOCUS_ORDER = [
  "name",
  "sku",
  "brand",
  "type",
  "categoryId",
  "condition",
  "shortDescription",
  "description",
  "processor",
  "ram",
  "storage",
  "graphics",
  "display",
  "operatingSystem",
  "connectivity",
  "battery",
  "additional",
  "price",
  "salePrice",
  "saleStartDate",
  "saleEndDate",
  "wholesalePrice",
  "badges",
  "highlights",
  "initialQuantity",
  "lowStockThreshold",
  "featuredOrder",
  "images",
  "status",
];

function toFormValues(product) {
  if (!product) {
    return {
      ...EMPTY_PRODUCT_FORM,
      additional: [],
      images: [],
      badges: [],
      highlights: [],
    };
  }

  const specs = product.specifications || {};
  return {
    name: product.name || "",
    sku: product.sku || "",
    brand: product.brand || "",
    type: product.type || "laptop",
    categoryId: product.categoryId || "",
    condition: product.condition || "new",
    shortDescription: product.shortDescription || "",
    description: product.description || "",
    processor: specs.processor || "",
    ram: specs.ram || "",
    storage: specs.storage || "",
    graphics: specs.graphics || "",
    display: specs.display || "",
    operatingSystem: specs.operatingSystem || "",
    connectivity: specs.connectivity || "",
    battery: specs.battery || "",
    additional: Array.isArray(product.additionalSpecs)
      ? product.additionalSpecs.map((entry) => ({
          label: entry.label || "",
          value: entry.value || "",
        }))
      : [],
    price:
      product.retailPrice != null && product.retailPrice !== ""
        ? String(product.retailPrice)
        : "",
    salePrice:
      product.salePriceRaw != null && product.salePriceRaw !== ""
        ? String(product.salePriceRaw)
        : "",
    saleStartDate: toDateTimeLocal(product.saleStartDate),
    saleEndDate: toDateTimeLocal(product.saleEndDate),
    wholesalePrice:
      product.wholesalePrice != null && product.wholesalePrice !== ""
        ? String(product.wholesalePrice)
        : "",
    badges: Array.isArray(product.badgeLabels)
      ? product.badgeLabels.filter((badge) => PRODUCT_BADGES.includes(badge))
      : [],
    highlights: Array.isArray(product.highlights)
      ? [...product.highlights]
      : [],
    initialQuantity: "0",
    lowStockThreshold: String(DEFAULT_LOW_STOCK_THRESHOLD),
    status: product.status || "draft",
    featured: Boolean(product.featured),
    featuredOrder: String(product.featuredOrder ?? 0),
    images: Array.isArray(product.imageObjects)
      ? product.imageObjects
          .filter((image) => image?.url)
          .map((image) => ({
            url: image.url,
            publicId: image.publicId || "",
            alt: image.alt || "",
          }))
      : [],
  };
}

/* --------------------------------------------------------- server errors */

const ERROR_MATCHERS = [
  [/^Product name/i, "name"],
  [/^SKU/i, "sku"],
  [/^Brand/i, "brand"],
  [/category/i, "categoryId"],
  [/^Type\b/i, "type"],
  [/^Condition\b/i, "condition"],
  [/^Short description/i, "shortDescription"],
  [/^Description\b/i, "description"],
  [/Specifications processor/i, "processor"],
  [/Specifications ram/i, "ram"],
  [/Specifications storage/i, "storage"],
  [/Specifications graphics/i, "graphics"],
  [/Specifications display/i, "display"],
  [/Specifications operatingSystem/i, "operatingSystem"],
  [/Specifications connectivity/i, "connectivity"],
  [/Specifications battery/i, "battery"],
  [/Additional specification|Specifications additional/i, "additional"],
  [/^Retail price/i, "price"],
  [/^Sale price/i, "salePrice"],
  [/^Sale start date/i, "saleStartDate"],
  [/^Sale end date/i, "saleEndDate"],
  [/Wholesale price/i, "wholesalePrice"],
  [/^Badges|^At most \d+ badges/i, "badges"],
  [/^Highlights|^At most \d+ highlights|^Each highlight|^Highlight \d/i, "highlights"],
  [/^Featured order/i, "featuredOrder"],
  [/image/i, "images"],
  [/Initial quantity/i, "initialQuantity"],
  [/Low stock threshold/i, "lowStockThreshold"],
  [/^Status\b/i, "status"],
  [/^Featured\b/i, "featured"],
];

/** Map backend validation messages onto the matching form fields. */
function mapServerErrors(messages) {
  const fieldErrors = {};
  const general = [];

  messages.forEach((message) => {
    const match = ERROR_MATCHERS.find(([pattern]) => pattern.test(message));
    if (!match) {
      general.push(message);
      return;
    }
    const field = match[1];
    fieldErrors[field] = fieldErrors[field]
      ? `${fieldErrors[field]} ${message}`
      : message;
  });

  return { fieldErrors, general };
}

/* ------------------------------------------------------------------ form */

function ProductForm({
  product,
  categories,
  inventory,
  inventoryLoading,
  onSave,
}) {
  const isEdit = Boolean(product);
  const [values, setValues] = useState(() => toFormValues(product));
  const [errors, setErrors] = useState({});
  const [serverMessages, setServerMessages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);

  const persistedPublicIds = useMemo(
    () =>
      (product?.imageObjects || [])
        .map((image) => image?.publicId)
        .filter(Boolean),
    [product],
  );

  const categoryOptions = categories.filter(
    (category) =>
      category.type === values.type || category.id === values.categoryId,
  );
  const isLaptop = values.type === "laptop";

  function setField(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
    if (serverMessages.length > 0) setServerMessages([]);
  }

  function handleTypeChange(type) {
    setValues((current) => {
      const stillValid = categories.some(
        (category) => category.type === type && category.id === current.categoryId,
      );
      return { ...current, type, categoryId: stillValid ? current.categoryId : "" };
    });
    if (errors.categoryId) {
      setErrors((current) => ({ ...current, categoryId: undefined }));
    }
  }

  function updateAdditional(index, key, value) {
    setValues((current) => ({
      ...current,
      additional: current.additional.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row,
      ),
    }));
    if (errors.additional) {
      setErrors((current) => ({ ...current, additional: undefined }));
    }
  }

  function addAdditionalRow() {
    setValues((current) => {
      if (current.additional.length >= MAX_ADDITIONAL_SPECS) return current;
      return {
        ...current,
        additional: [...current.additional, { label: "", value: "" }],
      };
    });
  }

  function removeAdditionalRow(index) {
    setValues((current) => ({
      ...current,
      additional: current.additional.filter((_, rowIndex) => rowIndex !== index),
    }));
    if (errors.additional) {
      setErrors((current) => ({ ...current, additional: undefined }));
    }
  }

  function toggleBadge(label) {
    setValues((current) => {
      const active = current.badges.includes(label);
      if (active) {
        return {
          ...current,
          badges: current.badges.filter((badge) => badge !== label),
        };
      }
      if (current.badges.length >= MAX_PRODUCT_BADGES) return current;
      return { ...current, badges: [...current.badges, label] };
    });
    if (errors.badges) {
      setErrors((current) => ({ ...current, badges: undefined }));
    }
    if (serverMessages.length > 0) setServerMessages([]);
  }

  function updateHighlight(index, value) {
    setValues((current) => ({
      ...current,
      highlights: current.highlights.map((entry, entryIndex) =>
        entryIndex === index ? value : entry,
      ),
    }));
    if (errors.highlights) {
      setErrors((current) => ({ ...current, highlights: undefined }));
    }
    if (serverMessages.length > 0) setServerMessages([]);
  }

  function addHighlight(value = "") {
    setValues((current) => {
      if (current.highlights.length >= MAX_PRODUCT_HIGHLIGHTS) return current;
      const trimmed = value.trim();
      if (
        trimmed &&
        current.highlights.some(
          (entry) => entry.trim().toLowerCase() === trimmed.toLowerCase(),
        )
      ) {
        return current;
      }
      return { ...current, highlights: [...current.highlights, value] };
    });
    if (errors.highlights) {
      setErrors((current) => ({ ...current, highlights: undefined }));
    }
  }

  function removeHighlight(index) {
    setValues((current) => ({
      ...current,
      highlights: current.highlights.filter(
        (_, entryIndex) => entryIndex !== index,
      ),
    }));
    if (errors.highlights) {
      setErrors((current) => ({ ...current, highlights: undefined }));
    }
  }

  function clearPromotion() {
    setValues((current) => ({
      ...current,
      salePrice: "",
      saleStartDate: "",
      saleEndDate: "",
    }));
    setErrors((current) => ({
      ...current,
      salePrice: undefined,
      saleStartDate: undefined,
      saleEndDate: undefined,
    }));
    if (serverMessages.length > 0) setServerMessages([]);
  }

  function validate() {
    const next = {};
    const name = values.name.trim();

    if (!name) next.name = "Product name is required.";
    else if (name.length < 2) next.name = "Use at least 2 characters.";
    else if (name.length > 160) next.name = "Keep the product name under 160 characters.";

    const sku = values.sku.trim().toUpperCase();
    if (!sku) {
      next.sku = "SKU is required.";
    } else if (sku.length > 40) {
      next.sku = "SKU must be 40 characters or fewer.";
    } else if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(sku)) {
      next.sku =
        "Use uppercase letters, numbers, dots, underscores or dashes, starting with a letter or number.";
    }

    const brand = values.brand.trim();
    if (!brand) next.brand = "Brand is required.";
    else if (brand.length > 80) next.brand = "Keep the brand under 80 characters.";

    if (!values.categoryId) next.categoryId = "Choose a category for this product.";

    const shortDescription = values.shortDescription.trim();
    if (shortDescription.length > 300) {
      next.shortDescription = "Keep the short description under 300 characters.";
    }

    const description = values.description.trim();
    if (description.length > 5000) {
      next.description = "Keep the full description under 5,000 characters.";
    }

    SPEC_FIELDS.forEach(({ key }) => {
      if (String(values[key] || "").trim().length > 160) {
        next[key] = "Keep this specification under 160 characters.";
      }
    });

    const filledAdditional = values.additional.filter(
      (row) => row.label.trim() || row.value.trim(),
    );
    if (filledAdditional.length > MAX_ADDITIONAL_SPECS) {
      next.additional = `Add at most ${MAX_ADDITIONAL_SPECS} additional specifications.`;
    } else {
      const badRow = filledAdditional.findIndex(
        (row) => !row.label.trim() || !row.value.trim(),
      );
      if (badRow !== -1) {
        next.additional = `Additional specification ${badRow + 1} needs both a label and a value.`;
      } else if (filledAdditional.some((row) => row.label.trim().length > 80)) {
        next.additional = "Additional specification labels must be 80 characters or fewer.";
      } else if (filledAdditional.some((row) => row.value.trim().length > 200)) {
        next.additional = "Additional specification values must be 200 characters or fewer.";
      }
    }

    const price = Number(values.price);
    if (values.price === "" || values.price === null || Number.isNaN(price)) {
      next.price = "Retail price is required.";
    } else if (price <= 0) {
      next.price = "Retail price must be greater than 0.";
    } else if (price > 1000000000) {
      next.price = "Retail price must not exceed 1,000,000,000.";
    }

    const hasSalePrice = String(values.salePrice ?? "").trim() !== "";
    if (hasSalePrice) {
      const salePrice = Number(values.salePrice);
      if (Number.isNaN(salePrice)) {
        next.salePrice = "Sale price must be a valid number.";
      } else if (salePrice <= 0) {
        next.salePrice = "Sale price must be greater than 0.";
      } else if (salePrice > 1000000000) {
        next.salePrice = "Sale price must not exceed 1,000,000,000.";
      } else if (!next.price && salePrice >= price) {
        next.salePrice = "Sale price must be below the retail price.";
      }
    }

    const saleStart = values.saleStartDate
      ? new Date(values.saleStartDate)
      : null;
    const saleEnd = values.saleEndDate ? new Date(values.saleEndDate) : null;
    if (values.saleStartDate && Number.isNaN(saleStart?.getTime())) {
      next.saleStartDate = "Sale start date must be a valid date.";
    }
    if (values.saleEndDate && Number.isNaN(saleEnd?.getTime())) {
      next.saleEndDate = "Sale end date must be a valid date.";
    }
    if (
      saleStart &&
      saleEnd &&
      !Number.isNaN(saleStart.getTime()) &&
      !Number.isNaN(saleEnd.getTime()) &&
      saleEnd.getTime() < saleStart.getTime()
    ) {
      next.saleEndDate = "Sale end date must be on or after the sale start date.";
    }

    if (values.badges.length > MAX_PRODUCT_BADGES) {
      next.badges = `At most ${MAX_PRODUCT_BADGES} badges are allowed per product.`;
    }

    const cleanedHighlights = values.highlights
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (values.highlights.length > MAX_PRODUCT_HIGHLIGHTS) {
      next.highlights = `At most ${MAX_PRODUCT_HIGHLIGHTS} highlights are allowed per product.`;
    } else if (cleanedHighlights.some((entry) => entry.length > MAX_HIGHLIGHT_LENGTH)) {
      next.highlights = `Each highlight must be ${MAX_HIGHLIGHT_LENGTH} characters or fewer.`;
    }

    const featuredOrderRaw = String(values.featuredOrder ?? "").trim();
    if (featuredOrderRaw !== "") {
      const featuredOrder = Number(featuredOrderRaw);
      if (
        !Number.isInteger(featuredOrder) ||
        featuredOrder < 0 ||
        featuredOrder > 9999
      ) {
        next.featuredOrder =
          "Featured order must be a whole number between 0 and 9999.";
      }
    }

    const wholesale = Number(values.wholesalePrice);
    if (
      values.wholesalePrice === "" ||
      values.wholesalePrice === null ||
      Number.isNaN(wholesale)
    ) {
      next.wholesalePrice = "Wholesale price is required.";
    } else if (wholesale <= 0) {
      next.wholesalePrice = "Wholesale price must be greater than 0.";
    } else if (wholesale > 1000000000) {
      next.wholesalePrice = "Wholesale price must not exceed 1,000,000,000.";
    } else if (!next.price && wholesale > price) {
      next.wholesalePrice = "Wholesale price must not exceed the retail price.";
    }

    if (!isEdit) {
      const quantity = Number(values.initialQuantity);
      if (values.initialQuantity === "" || Number.isNaN(quantity)) {
        next.initialQuantity = "Opening stock quantity is required.";
      } else if (!Number.isInteger(quantity)) {
        next.initialQuantity = "Stock must be a whole number.";
      } else if (quantity < 0 || quantity > MAX_STOCK) {
        next.initialQuantity = `Enter a whole number between 0 and ${MAX_STOCK.toLocaleString("en-US")}.`;
      }

      const threshold = Number(values.lowStockThreshold);
      if (values.lowStockThreshold === "" || Number.isNaN(threshold)) {
        next.lowStockThreshold = "Low-stock threshold is required.";
      } else if (!Number.isInteger(threshold)) {
        next.lowStockThreshold = "Threshold must be a whole number.";
      } else if (threshold < 0 || threshold > MAX_STOCK) {
        next.lowStockThreshold = `Enter a whole number between 0 and ${MAX_STOCK.toLocaleString("en-US")}.`;
      }
    }

    if (values.images.length > MAX_PRODUCT_IMAGES) {
      next.images = `A product can have at most ${MAX_PRODUCT_IMAGES} images.`;
    } else if (values.status === "active" && values.images.length === 0) {
      next.images = "Active products need at least one image.";
    }

    return next;
  }

  function focusFirstError(nextErrors) {
    const firstKey = FOCUS_ORDER.find((key) => nextErrors[key]);
    if (!firstKey) return;

    let element = null;
    if (firstKey === "additional") {
      element =
        document.querySelector("[data-additional-label]") ||
        document.getElementById("sec-specs");
    } else if (firstKey === "images") {
      element = document.getElementById("sec-images");
    } else if (FIELD_IDS[firstKey]) {
      element = document.getElementById(FIELD_IDS[firstKey]);
    }

    if (!element) return;
    if (typeof element.focus === "function" && element.tagName !== "H2") {
      element.focus({ preventScroll: true });
    }
    element.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    if (uploadingImages) {
      setServerMessages([
        "Wait for image uploads to finish before saving the product.",
      ]);
      return;
    }

    setServerMessages([]);
    const next = validate();
    setErrors(next);

    if (Object.keys(next).length > 0) {
      focusFirstError(next);
      return;
    }

    const cleanName = values.name.trim();
    const cleanImages = values.images.map((image, index) => ({
      url: image.url,
      publicId: image.publicId || "",
      alt: image.alt || cleanName,
      isPrimary: index === 0,
    }));

    const payload = {
      name: cleanName,
      sku: values.sku.trim().toUpperCase(),
      brand: values.brand.trim(),
      type: values.type,
      categoryId: values.categoryId,
      condition: values.condition,
      shortDescription: values.shortDescription.trim(),
      description: values.description.trim(),
      specifications: {
        processor: values.processor.trim(),
        ram: values.ram.trim(),
        storage: values.storage.trim(),
        graphics: values.graphics.trim(),
        display: values.display.trim(),
        operatingSystem: values.operatingSystem.trim(),
        connectivity: values.connectivity.trim(),
        battery: values.battery.trim(),
        additional: values.additional
          .filter((row) => row.label.trim() && row.value.trim())
          .map((row) => ({
            label: row.label.trim(),
            value: row.value.trim(),
          })),
      },
      retailPrice: Number(values.price),
      wholesalePrice: Number(values.wholesalePrice),
      salePrice: String(values.salePrice ?? "").trim() === ""
        ? null
        : Number(values.salePrice),
      saleStartDate: fromDateTimeLocal(values.saleStartDate),
      saleEndDate: fromDateTimeLocal(values.saleEndDate),
      badges: [...values.badges],
      highlights: values.highlights
        .map((entry) => entry.trim())
        .filter(Boolean),
      featuredOrder: values.featured
        ? Number(String(values.featuredOrder ?? "").trim() || 0)
        : 0,
      images: cleanImages,
      featured: Boolean(values.featured),
      status: values.status,
    };

    if (!isEdit) {
      payload.inventory = {
        quantity: Number(values.initialQuantity),
        lowStockThreshold: Number(values.lowStockThreshold),
      };
    }

    setSaving(true);
    try {
      await onSave(payload);
    } catch (error) {
      const messages =
        Array.isArray(error?.errors) && error.errors.length > 0
          ? error.errors
          : [
              error?.message ||
                "The product could not be saved. Please try again.",
            ];
      const { fieldErrors } = mapServerErrors(messages);
      setServerMessages(messages);
      setErrors((current) => ({ ...current, ...fieldErrors }));
      focusFirstError(fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  const inputClass = (field, extra = "") =>
    `field text-[13px] ${extra} ${
      errors[field]
        ? "border-danger focus:border-danger focus:shadow-[0_0_0_4px_rgba(239,68,68,0.1)]"
        : ""
    }`;

  const errorCount = Object.values(errors).filter(Boolean).length;
  const additionalCount = values.additional.length;
  const salePriceNumber = Number(values.salePrice);
  const retailPriceNumber = Number(values.price);
  const hasPromotionFields = Boolean(
    String(values.salePrice ?? "").trim() ||
      values.saleStartDate ||
      values.saleEndDate,
  );
  const salePreviewPercent =
    String(values.salePrice ?? "").trim() &&
    Number.isFinite(salePriceNumber) &&
    salePriceNumber > 0 &&
    Number.isFinite(retailPriceNumber) &&
    retailPriceNumber > 0 &&
    salePriceNumber < retailPriceNumber
      ? Math.round(((retailPriceNumber - salePriceNumber) / retailPriceNumber) * 100)
      : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {(errorCount > 0 || serverMessages.length > 0) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12px] font-semibold text-rose-800"
        >
          <AlertCircle className="mt-px size-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            {errorCount > 0 && (
              <p>
                Please fix {errorCount} field{errorCount === 1 ? "" : "s"}{" "}
                highlighted below before saving.
              </p>
            )}
            {serverMessages.length > 0 && (
              <ul
                className={`space-y-0.5 ${errorCount > 0 ? "mt-1" : ""} font-medium`}
              >
                {serverMessages.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------------------------------------------------- left column */}
        <div className="min-w-0 space-y-5">
          <section className={CARD} aria-labelledby="sec-basic">
            <h2
              id="sec-basic"
              className="mb-4 text-[14px] font-extrabold tracking-[-0.01em] text-ink"
            >
              Basic Information
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Product name"
                htmlFor="product-name"
                required
                error={errors.name}
                className="sm:col-span-2"
              >
                <input
                  id="product-name"
                  type="text"
                  value={values.name}
                  onChange={(event) => setField("name", event.target.value)}
                  placeholder="e.g. Lenovo ThinkPad T14 Gen 2"
                  maxLength={160}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "product-name-error" : undefined}
                  className={inputClass("name")}
                />
              </FormField>

              <FormField
                label="SKU"
                htmlFor="product-sku"
                required
                error={errors.sku}
                hint="Unique stock code: uppercase letters, numbers, dots, underscores or dashes."
              >
                <input
                  id="product-sku"
                  type="text"
                  value={values.sku}
                  onChange={(event) =>
                    setField("sku", event.target.value.toUpperCase())
                  }
                  placeholder="e.g. LZ-LP-021"
                  maxLength={40}
                  aria-invalid={Boolean(errors.sku)}
                  aria-describedby={errors.sku ? "product-sku-error" : undefined}
                  className={`${inputClass("sku")} font-mono uppercase`}
                />
              </FormField>

              <FormField
                label="Brand"
                htmlFor="product-brand"
                required
                error={errors.brand}
              >
                <input
                  id="product-brand"
                  type="text"
                  value={values.brand}
                  onChange={(event) => setField("brand", event.target.value)}
                  placeholder="e.g. Lenovo, Dell, HP, Apple"
                  maxLength={80}
                  aria-invalid={Boolean(errors.brand)}
                  aria-describedby={errors.brand ? "product-brand-error" : undefined}
                  className={inputClass("brand")}
                />
              </FormField>

              <FormField label="Product type" htmlFor="product-type" required>
                <div
                  id="product-type"
                  role="group"
                  aria-label="Product type"
                  className="grid grid-cols-2 gap-2"
                >
                  {PRODUCT_TYPE_OPTIONS.map((option) => {
                    const active = values.type === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleTypeChange(option.value)}
                        className={`h-[42px] rounded-xl border text-[12.5px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${
                          active
                            ? "border-brand bg-brand-light text-brand shadow-[inset_0_0_0_1px_var(--color-brand)]"
                            : "border-line bg-white text-ink-600 hover:border-ink/20"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </FormField>

              <FormField
                label="Category"
                htmlFor="product-category"
                required
                error={errors.categoryId}
                hint={
                  categoryOptions.length === 0
                    ? "No categories exist for this type yet — add one under Categories."
                    : undefined
                }
              >
                <select
                  id="product-category"
                  value={values.categoryId}
                  onChange={(event) => setField("categoryId", event.target.value)}
                  aria-invalid={Boolean(errors.categoryId)}
                  aria-describedby={
                    errors.categoryId ? "product-category-error" : undefined
                  }
                  className={`${inputClass("categoryId")} cursor-pointer`}
                >
                  <option value="">Select a category…</option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                      {category.status === "inactive" ? " (inactive)" : ""}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Condition" htmlFor="product-condition" required>
                <select
                  id="product-condition"
                  value={values.condition}
                  onChange={(event) => setField("condition", event.target.value)}
                  className={`${inputClass("condition")} cursor-pointer`}
                >
                  {CONDITION_OPTIONS_ADMIN.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </section>

          <section className={CARD} aria-labelledby="sec-description">
            <h2
              id="sec-description"
              className="mb-4 text-[14px] font-extrabold tracking-[-0.01em] text-ink"
            >
              Descriptions
            </h2>
            <div className="space-y-4">
              <FormField
                label="Short description"
                htmlFor="product-short"
                optional
                error={errors.shortDescription}
                hint={`One line for cards and listings (${values.shortDescription.trim().length}/300).`}
              >
                <input
                  id="product-short"
                  type="text"
                  value={values.shortDescription}
                  onChange={(event) =>
                    setField("shortDescription", event.target.value)
                  }
                  placeholder='e.g. 14" FHD | Core i7 | 16GB | 512GB SSD'
                  maxLength={300}
                  aria-invalid={Boolean(errors.shortDescription)}
                  aria-describedby={
                    errors.shortDescription ? "product-short-error" : undefined
                  }
                  className={inputClass("shortDescription")}
                />
              </FormField>

              <FormField
                label="Full description"
                htmlFor="product-description"
                optional
                error={errors.description}
                hint={`Shown on the product page (${values.description.trim().length}/5000).`}
              >
                <textarea
                  id="product-description"
                  rows={5}
                  value={values.description}
                  onChange={(event) => setField("description", event.target.value)}
                  placeholder="Describe the product, who it is for and what makes it a good buy…"
                  maxLength={5000}
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={
                    errors.description ? "product-description-error" : undefined
                  }
                  className={inputClass(
                    "description",
                    "min-h-[120px] resize-y leading-relaxed",
                  )}
                />
              </FormField>
            </div>
          </section>

          <section className={CARD} aria-labelledby="sec-specs">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2
                  id="sec-specs"
                  className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                >
                  Specifications
                </h2>
                <p className="mt-0.5 text-[11.5px] text-ink-500">
                  {isLaptop
                    ? "Recommended for laptops — these appear as the key specs on the product page."
                    : "Optional for accessories — use them for material, capacity or compatibility."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {SPEC_FIELDS.map((field) => {
                const id = `spec-${field.key}`;
                return (
                  <FormField
                    key={field.key}
                    label={field.label}
                    htmlFor={id}
                    optional
                    error={errors[field.key]}
                    className={WIDE_SPEC_KEYS.has(field.key) ? "sm:col-span-2" : ""}
                  >
                    <input
                      id={id}
                      type="text"
                      value={values[field.key] || ""}
                      onChange={(event) =>
                        setField(field.key, event.target.value)
                      }
                      placeholder={field.placeholder}
                      maxLength={160}
                      aria-invalid={Boolean(errors[field.key])}
                      aria-describedby={
                        errors[field.key] ? `${id}-error` : undefined
                      }
                      className={inputClass(field.key)}
                    />
                  </FormField>
                );
              })}
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="field-label mb-0">
                    Additional specifications{" "}
                    <span className="font-normal text-ink-400">
                      ({additionalCount}/{MAX_ADDITIONAL_SPECS})
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-ink-500">
                    Optional label / value pairs such as Warranty, Ports or
                    Weight. Empty rows are ignored.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addAdditionalRow}
                  disabled={additionalCount >= MAX_ADDITIONAL_SPECS}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-brand/25 bg-brand-light px-3 text-[11.5px] font-bold text-brand transition-colors hover:border-brand/45 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add specification
                </button>
              </div>

              {errorCount > 0 && errors.additional && (
                <p
                  id="spec-additional-error"
                  role="alert"
                  className="mt-2 text-[11px] font-medium text-danger"
                >
                  {errors.additional}
                </p>
              )}

              {additionalCount > 0 && (
                <ul className="mt-3 space-y-2.5">
                  {values.additional.map((row, index) => (
                    <li
                      key={index}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-line bg-surface/50 p-2.5 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)_auto]"
                    >
                      <input
                        data-additional-label
                        type="text"
                        value={row.label}
                        onChange={(event) =>
                          updateAdditional(index, "label", event.target.value)
                        }
                        placeholder="Label (e.g. Warranty)"
                        maxLength={80}
                        aria-label={`Additional specification ${index + 1} label`}
                        className="field h-9 text-[12px]"
                      />
                      <input
                        type="text"
                        value={row.value}
                        onChange={(event) =>
                          updateAdditional(index, "value", event.target.value)
                        }
                        placeholder="Value (e.g. 1 Year Official Warranty)"
                        maxLength={200}
                        aria-label={`Additional specification ${index + 1} value`}
                        className="field h-9 text-[12px]"
                      />
                      <button
                        type="button"
                        onClick={() => removeAdditionalRow(index)}
                        aria-label={`Remove additional specification ${index + 1}`}
                        className="grid size-9 place-items-center justify-self-end rounded-lg border border-line bg-white text-ink-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className={CARD} aria-labelledby="sec-badges">
            <div className="mb-4">
              <h2
                id="sec-badges"
                className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
              >
                Badges &amp; Highlights
              </h2>
              <p className="mt-0.5 text-[11.5px] text-ink-500">
                Optional labels and short selling points shown on product cards
                and the product page. Badges appear publicly only while the
                product is Active.
              </p>
            </div>

            <fieldset>
              <legend className="field-label mb-0">
                Product badges{" "}
                <span className="font-normal text-ink-400">
                  ({values.badges.length}/{MAX_PRODUCT_BADGES})
                </span>
              </legend>
              <p className="mb-2.5 mt-1 text-[11px] leading-snug text-ink-500">
                Choose up to {MAX_PRODUCT_BADGES}. Only use badges that are
                genuinely true for this product (e.g. Limited Stock only when
                stock is actually low).
              </p>
              <div
                id="sec-badges-options"
                role="group"
                aria-label="Product badges"
                className="flex flex-wrap gap-2"
              >
                {PRODUCT_BADGES.map((label) => {
                  const active = values.badges.includes(label);
                  const disabled =
                    !active && values.badges.length >= MAX_PRODUCT_BADGES;
                  return (
                    <button
                      key={label}
                      type="button"
                      role="checkbox"
                      aria-checked={active}
                      disabled={disabled}
                      onClick={() => toggleBadge(label)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45 ${
                        active
                          ? "border-brand bg-brand-light text-brand shadow-[inset_0_0_0_1px_var(--color-brand)]"
                          : "border-line bg-white text-ink-600 hover:border-ink/25"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`grid size-4 place-items-center rounded-full border ${
                          active
                            ? "border-brand bg-brand text-white"
                            : "border-ink-400/60 bg-white text-transparent"
                        }`}
                      >
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                      {label}
                    </button>
                  );
                })}
              </div>
              {errors.badges && (
                <p role="alert" className="mt-2 text-[11px] font-medium text-danger">
                  {errors.badges}
                </p>
              )}
            </fieldset>

            <div className="mt-5 border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="field-label mb-0">
                    Highlights{" "}
                    <span className="font-normal text-ink-400">
                      ({values.highlights.length}/{MAX_PRODUCT_HIGHLIGHTS})
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-ink-500">
                    Short, accurate selling points (max {MAX_HIGHLIGHT_LENGTH}{" "}
                    characters each). Empty rows are ignored.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addHighlight("")}
                  disabled={values.highlights.length >= MAX_PRODUCT_HIGHLIGHTS}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-brand/25 bg-brand-light px-3 text-[11.5px] font-bold text-brand transition-colors hover:border-brand/45 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-45"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add highlight
                </button>
              </div>

              {isLaptop && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wide text-ink-400">
                    Quick add:
                  </span>
                  {HIGHLIGHT_SUGGESTIONS.map((suggestion) => {
                    const added = values.highlights.some(
                      (entry) =>
                        entry.trim().toLowerCase() === suggestion.toLowerCase(),
                    );
                    return (
                      <button
                        key={suggestion}
                        type="button"
                        disabled={
                          added ||
                          values.highlights.length >= MAX_PRODUCT_HIGHLIGHTS
                        }
                        onClick={() => addHighlight(suggestion)}
                        className="rounded-full border border-line bg-white px-2.5 py-1 text-[10.5px] font-bold text-ink-600 transition-colors hover:border-brand/35 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-40"
                      >
                        {added ? `✓ ${suggestion}` : `+ ${suggestion}`}
                      </button>
                    );
                  })}
                </div>
              )}

              {errors.highlights && (
                <p role="alert" className="mt-2 text-[11px] font-medium text-danger">
                  {errors.highlights}
                </p>
              )}

              {values.highlights.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {values.highlights.map((highlight, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <input
                        id={`product-highlight-${index}`}
                        type="text"
                        value={highlight}
                        onChange={(event) =>
                          updateHighlight(index, event.target.value)
                        }
                        placeholder="e.g. Core i7 · 16GB RAM · 512GB SSD"
                        maxLength={MAX_HIGHLIGHT_LENGTH}
                        aria-label={`Highlight ${index + 1}`}
                        className="field h-9 text-[12px]"
                      />
                      <span className="w-10 shrink-0 text-right text-[10px] tabular-nums text-ink-400">
                        {highlight.trim().length}/{MAX_HIGHLIGHT_LENGTH}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeHighlight(index)}
                        aria-label={`Remove highlight ${index + 1}`}
                        className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className={CARD} aria-labelledby="sec-images">
            <h2
              id="sec-images"
              className="mb-4 text-[14px] font-extrabold tracking-[-0.01em] text-ink"
            >
              Product Images
            </h2>
            <ProductImagePicker
              images={values.images}
              onChange={(images) => setField("images", images)}
              maxImages={MAX_PRODUCT_IMAGES}
              error={errors.images}
              persistedPublicIds={persistedPublicIds}
              onUploadingChange={setUploadingImages}
            />
            {uploadingImages && (
              <p
                role="status"
                className="mt-2 text-[11px] font-semibold text-brand"
              >
                Image uploads are in progress. Saving is disabled until they
                finish.
              </p>
            )}
          </section>
        </div>

        {/* --------------------------------------------------- right column */}
        <div className="min-w-0 space-y-5 xl:sticky xl:top-6 xl:self-start">
          <section className={CARD} aria-labelledby="sec-pricing">
            <h2
              id="sec-pricing"
              className="mb-4 text-[14px] font-extrabold tracking-[-0.01em] text-ink"
            >
              Pricing &amp; Stock
            </h2>
            <div className="space-y-4">
              <FormField
                label="Retail price (PKR)"
                htmlFor="product-price"
                required
                error={errors.price}
                hint="Public price shown to customers."
              >
                <input
                  id="product-price"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="100"
                  value={values.price}
                  onChange={(event) => setField("price", event.target.value)}
                  placeholder="e.g. 189000"
                  aria-invalid={Boolean(errors.price)}
                  aria-describedby={errors.price ? "product-price-error" : undefined}
                  className={inputClass("price")}
                />
              </FormField>

              <div className="rounded-xl border border-line bg-surface/50 p-3.5">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-bold text-ink">
                      Promotional pricing
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-500">
                      Optional limited-time sale. Leave the sale price empty to
                      show the regular retail price only.
                    </p>
                  </div>
                  {hasPromotionFields && (
                    <button
                      type="button"
                      onClick={clearPromotion}
                      className="shrink-0 text-[10.5px] font-bold text-ink-500 underline-offset-2 transition-colors hover:text-danger hover:underline"
                    >
                      Clear sale
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  <FormField
                    label="Sale price (PKR)"
                    htmlFor="product-sale-price"
                    optional
                    error={errors.salePrice}
                    hint="Must be greater than 0 and below the retail price. Only shown to customers while the sale is active."
                  >
                    <input
                      id="product-sale-price"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="100"
                      value={values.salePrice}
                      onChange={(event) =>
                        setField("salePrice", event.target.value)
                      }
                      placeholder="e.g. 169000"
                      aria-invalid={Boolean(errors.salePrice)}
                      aria-describedby={
                        errors.salePrice ? "product-sale-price-error" : undefined
                      }
                      className={inputClass("salePrice")}
                    />
                  </FormField>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField
                      label="Sale starts"
                      htmlFor="product-sale-start"
                      optional
                      error={errors.saleStartDate}
                    >
                      <input
                        id="product-sale-start"
                        type="datetime-local"
                        value={values.saleStartDate}
                        onChange={(event) =>
                          setField("saleStartDate", event.target.value)
                        }
                        aria-invalid={Boolean(errors.saleStartDate)}
                        aria-describedby={
                          errors.saleStartDate
                            ? "product-sale-start-error"
                            : undefined
                        }
                        className={inputClass("saleStartDate")}
                      />
                    </FormField>
                    <FormField
                      label="Sale ends"
                      htmlFor="product-sale-end"
                      optional
                      error={errors.saleEndDate}
                    >
                      <input
                        id="product-sale-end"
                        type="datetime-local"
                        value={values.saleEndDate}
                        onChange={(event) =>
                          setField("saleEndDate", event.target.value)
                        }
                        aria-invalid={Boolean(errors.saleEndDate)}
                        aria-describedby={
                          errors.saleEndDate
                            ? "product-sale-end-error"
                            : undefined
                        }
                        className={inputClass("saleEndDate")}
                      />
                    </FormField>
                  </div>

                  {salePreviewPercent != null && (
                    <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700">
                      Customers will see a {salePreviewPercent}% discount while
                      this sale is within its active window. Expired or
                      future-dated sales automatically show the regular price.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-violet/15 bg-violet/[0.04] px-3.5 py-3">
                <div className="flex items-start gap-2">
                  <Info
                    className="mt-0.5 size-3.5 shrink-0 text-violet-dark"
                    aria-hidden="true"
                  />
                  <p className="text-[11px] leading-relaxed text-ink-600">
                    <span className="font-bold text-ink">Private field.</span>{" "}
                    Wholesale prices are shown only in the admin dashboard and
                    are never displayed on the public website.
                  </p>
                </div>
              </div>

              <FormField
                label="Wholesale price (PKR)"
                htmlFor="product-wholesale"
                required
                error={errors.wholesalePrice}
                hint="Trade/reseller price. Admin-only."
              >
                <input
                  id="product-wholesale"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="100"
                  value={values.wholesalePrice}
                  onChange={(event) =>
                    setField("wholesalePrice", event.target.value)
                  }
                  placeholder="e.g. 181000"
                  aria-invalid={Boolean(errors.wholesalePrice)}
                  aria-describedby={
                    errors.wholesalePrice ? "product-wholesale-error" : undefined
                  }
                  className={inputClass("wholesalePrice")}
                />
              </FormField>

              {isEdit ? (
                <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-bold text-ink">
                      Current inventory
                    </p>
                    <Link
                      to="/admin/inventory"
                      className="text-[11px] font-bold text-brand transition-colors hover:text-brand-dark"
                    >
                      Manage in Inventory
                    </Link>
                  </div>
                  {inventoryLoading ? (
                    <p
                      className="mt-2 flex items-center gap-1.5 text-[11.5px] text-ink-500"
                      role="status"
                    >
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      Loading stock…
                    </p>
                  ) : inventory ? (
                    <>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-extrabold text-ink">
                          {inventory.quantity} unit
                          {inventory.quantity === 1 ? "" : "s"} on hand
                        </span>
                        <StatusBadge
                          kind="stock"
                          value={inventory.stockLevel}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] leading-snug text-ink-500">
                        Low-stock threshold: {inventory.lowStockThreshold} unit
                        {inventory.lowStockThreshold === 1 ? "" : "s"}. Stock
                        quantities are changed from the Inventory page.
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-[11px] leading-snug text-ink-500">
                      No inventory record exists for this product yet. Set its
                      quantity and low-stock threshold from the Inventory page.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <FormField
                    label="Opening stock quantity"
                    htmlFor="product-stock"
                    required
                    error={errors.initialQuantity}
                    hint="Units available right now. You can adjust this later in Inventory."
                  >
                    <input
                      id="product-stock"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={values.initialQuantity}
                      onChange={(event) =>
                        setField("initialQuantity", event.target.value)
                      }
                      placeholder="e.g. 10"
                      aria-invalid={Boolean(errors.initialQuantity)}
                      aria-describedby={
                        errors.initialQuantity ? "product-stock-error" : undefined
                      }
                      className={inputClass("initialQuantity")}
                    />
                  </FormField>

                  <FormField
                    label="Low-stock threshold"
                    htmlFor="product-threshold"
                    required
                    error={errors.lowStockThreshold}
                    hint="Stock at or below this number is flagged as low stock."
                  >
                    <input
                      id="product-threshold"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={values.lowStockThreshold}
                      onChange={(event) =>
                        setField("lowStockThreshold", event.target.value)
                      }
                      placeholder="e.g. 5"
                      aria-invalid={Boolean(errors.lowStockThreshold)}
                      aria-describedby={
                        errors.lowStockThreshold
                          ? "product-threshold-error"
                          : undefined
                      }
                      className={inputClass("lowStockThreshold")}
                    />
                  </FormField>
                </>
              )}
            </div>
          </section>

          <section className={CARD} aria-labelledby="sec-publish">
            <h2
              id="sec-publish"
              className="mb-4 text-[14px] font-extrabold tracking-[-0.01em] text-ink"
            >
              Status &amp; Visibility
            </h2>
            <div className="space-y-4">
              <FormField
                label="Product status"
                htmlFor="product-status"
                required
                error={errors.status}
                hint="Active products are visible on the public website. Draft and Archived products stay admin-only."
              >
                <select
                  id="product-status"
                  value={values.status}
                  onChange={(event) => setField("status", event.target.value)}
                  className={`${inputClass("status")} cursor-pointer`}
                >
                  {PRODUCT_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                <Toggle
                  id="product-featured"
                  checked={values.featured}
                  onChange={(checked) => setField("featured", checked)}
                  label="Featured product"
                  description="Highlight this product in featured sections on the storefront. Only Active featured products appear publicly."
                />
              </div>

              {values.featured && (
                <FormField
                  label="Featured order"
                  htmlFor="product-featured-order"
                  optional
                  error={errors.featuredOrder}
                  hint="Lower numbers appear first in featured sections (0–9999). Products with the same order fall back to newest first."
                >
                  <input
                    id="product-featured-order"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="9999"
                    step="1"
                    value={values.featuredOrder}
                    onChange={(event) =>
                      setField("featuredOrder", event.target.value)
                    }
                    placeholder="0"
                    aria-invalid={Boolean(errors.featuredOrder)}
                    aria-describedby={
                      errors.featuredOrder
                        ? "product-featured-order-error"
                        : undefined
                    }
                    className={inputClass("featuredOrder")}
                  />
                </FormField>
              )}
            </div>
          </section>

          <div className="flex flex-col gap-2.5 sm:flex-row xl:flex-col">
            <Button
              type="submit"
              variant="blue"
              shape="rounded"
              size="md"
              className="w-full"
              disabled={saving || uploadingImages}
            >
              {saving || uploadingImages ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              {saving
                ? "Saving…"
                : uploadingImages
                  ? "Uploading images…"
                  : isEdit
                    ? "Save Changes"
                    : "Add Product"}
            </Button>
            <Link
              to="/admin/products"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-ink/15 bg-white text-[13px] font-semibold text-ink transition-colors hover:border-ink/35 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <X className="size-4" aria-hidden="true" />
              Cancel
            </Link>
          </div>

          <p className="text-[11px] leading-relaxed text-ink-400 xl:px-1">
            <ImageIcon className="mr-1 inline size-3" aria-hidden="true" />
            Saving stores this product in the Laptop Zone database. Active
            products need at least one image.
          </p>
        </div>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ page */

/** Add / Edit product page backed by the admin products API. */
export default function AdminProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  usePageTitle(isEdit ? "Admin · Edit Product" : "Admin · Add Product");

  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState(null);
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [inventory, setInventory] = useState(null);
  const [inventoryLoading, setInventoryLoading] = useState(isEdit);
  const [tick, setTick] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active || requestId !== requestRef.current) return null;
        setStatus("loading");
        setLoadError(null);
        setInventoryLoading(isEdit);
        return Promise.all([
          fetchAdminCategories(),
          isEdit ? fetchAdminProduct(id) : Promise.resolve(null),
          isEdit
            ? fetchInventoryItem(id).catch(() => null)
            : Promise.resolve(null),
        ]);
      })
      .then((result) => {
        if (!result || !active || requestId !== requestRef.current) return;
        const [categoryList, loadedProduct, loadedInventory] = result;
        setCategories(categoryList);
        setProduct(loadedProduct);
        setInventory(loadedInventory);
        setInventoryLoading(false);
        setStatus("ready");
      })
      .catch((error) => {
        if (!active || requestId !== requestRef.current) return;
        setInventoryLoading(false);
        if (isEdit && error?.isNotFound) {
          setStatus("notfound");
          return;
        }
        setLoadError(error);
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [id, isEdit, tick]);

  async function handleSave(payload) {
    let saved;
    if (isEdit) {
      saved = await updateProduct(id, payload);
    } else {
      saved = await createProduct(payload);
    }
    notifyAdminDataChanged();
    navigate("/admin/products", {
      state: {
        notice: isEdit
          ? `"${saved.name || payload.name}" was updated.`
          : `"${saved.name || payload.name}" was added to the catalogue.`,
      },
    });
  }

  if (status === "loading") {
    return (
      <>
        <AdminPageHeader
          eyebrow="Catalogue"
          title={isEdit ? "Edit Product" : "Add Product"}
          back={{ to: "/admin/products", label: "Back to Products" }}
        />
        <AdminLoadingBlock
          label={isEdit ? "Loading product" : "Loading product form"}
          rows={6}
        />
      </>
    );
  }

  if (status === "notfound") {
    return (
      <>
        <AdminPageHeader
          eyebrow="Catalogue"
          title="Product Not Found"
          back={{ to: "/admin/products", label: "Back to Products" }}
        />
        <div className={`${CARD} p-3`}>
          <EmptyState
            icon={Package}
            title="We couldn't find that product"
            description="It may have been deleted, or the link may be incorrect. Head back to the product list and pick another item."
            headingLevel="h2"
            headingClassName="text-[16px]"
            action={
              <Button to="/admin/products" variant="blue" shape="rounded" size="sm">
                Back to Products
              </Button>
            }
          />
        </div>
      </>
    );
  }

  if (status === "error") {
    return (
      <>
        <AdminPageHeader
          eyebrow="Catalogue"
          title={isEdit ? "Edit Product" : "Add Product"}
          back={{ to: "/admin/products", label: "Back to Products" }}
        />
        <AdminErrorPanel
          title="Couldn't load this product"
          message={loadError?.message}
          isServerUnavailable={Boolean(loadError?.isServerUnavailable)}
          onRetry={() => setTick((value) => value + 1)}
        />
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        eyebrow="Catalogue"
        title={isEdit ? "Edit Product" : "Add Product"}
        description={
          isEdit
            ? `Update details, pricing and images for “${product.name}”.`
            : "Fill in the product details below. Fields marked with * are required."
        }
        back={{ to: "/admin/products", label: "Back to Products" }}
      />

      {isEdit && product.status === "archived" && (
        <Notice tone="info" className="mb-4">
          This product is archived, so it is hidden from the public website.
          Change its status to Active to publish it again.
        </Notice>
      )}

      <ProductForm
        key={product?.id || "new"}
        product={product}
        categories={categories}
        inventory={inventory}
        inventoryLoading={inventoryLoading}
        onSave={handleSave}
      />
    </>
  );
}
