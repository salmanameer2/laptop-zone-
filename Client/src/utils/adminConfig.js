// Shared option lists, defaults and tiny helpers for the admin UI.
// Keeping them here means pages and filters always offer the same choices.

export const PRODUCT_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

export const CATEGORY_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export const CATEGORY_TYPE_OPTIONS = [
  { value: "laptop", label: "Laptop category" },
  { value: "accessory", label: "Accessory category" },
];

export const CONDITION_OPTIONS_ADMIN = [
  { value: "new", label: "New" },
  { value: "used", label: "Used" },
  { value: "refurbished", label: "Refurbished" },
];

export const PRODUCT_TYPE_OPTIONS = [
  { value: "laptop", label: "Laptop" },
  { value: "accessory", label: "Accessory" },
];

export const INQUIRY_STATUS_OPTIONS = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

export const INQUIRY_TYPE_OPTIONS = [
  { value: "product", label: "Product" },
  { value: "wholesale", label: "Wholesale" },
  { value: "general", label: "General" },
];

export const PRODUCTS_PER_PAGE = 8;
export const INQUIRIES_PER_PAGE = 6;
export const INVENTORY_PER_PAGE = 8;

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;
export const MAX_PRODUCT_IMAGES = 12;

/** Formats a whole number as PKR with thousands separators. */
export function formatPKRShort(value) {
  const number = Number(value) || 0;
  return `PKR ${new Intl.NumberFormat("en-PK").format(number)}`;
}

/** Compact PKR label for large metric cards, e.g. 13973900 -> "PKR 13.97M". */
export function formatPKRCompact(value) {
  const number = Number(value) || 0;
  if (number >= 1000000) return `PKR ${(number / 1000000).toFixed(2)}M`;
  return formatPKRShort(number);
}

/** Empty values for the Add Product form (matches the Phase 4 product API). */
export const EMPTY_PRODUCT_FORM = {
  name: "",
  sku: "",
  brand: "",
  type: "laptop",
  categoryId: "",
  condition: "new",
  shortDescription: "",
  description: "",
  processor: "",
  ram: "",
  storage: "",
  graphics: "",
  display: "",
  operatingSystem: "",
  connectivity: "",
  battery: "",
  additional: [],
  price: "",
  salePrice: "",
  saleStartDate: "",
  saleEndDate: "",
  wholesalePrice: "",
  badges: [],
  highlights: [],
  initialQuantity: "0",
  lowStockThreshold: String(DEFAULT_LOW_STOCK_THRESHOLD),
  status: "draft",
  featured: false,
  featuredOrder: "0",
  images: [],
};

/** Brand colours used by the dashboard charts (hex for SVG/inline styles). */
export const CHART_COLORS = {
  brand: "#1D5BF0",
  violet: "#692FFF",
  emerald: "#10B981",
  amber: "#F59E0B",
  rose: "#F43F5E",
  slate: "#94A3B8",
  sky: "#0EA5E9",
};
