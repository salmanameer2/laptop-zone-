/**
 * Shared catalogue constants used by Mongoose models, validators, and services.
 * Keeping these in one place avoids drift between schema enums and API checks.
 */

const PRODUCT_TYPES = Object.freeze(["Laptop", "Accessory"]);
const PRODUCT_CONDITIONS = Object.freeze(["New", "Used", "Refurbished"]);
const PRODUCT_STATUSES = Object.freeze(["Active", "Draft", "Archived"]);

const CATEGORY_TYPES = PRODUCT_TYPES;
const CATEGORY_STATUSES = Object.freeze(["Active", "Inactive"]);

const INVENTORY_STOCK_STATUSES = Object.freeze([
  "in_stock",
  "low_stock",
  "out_of_stock",
]);

const INQUIRY_TYPES = Object.freeze(["Product", "Wholesale", "General"]);
const INQUIRY_STATUSES = Object.freeze(["New", "In Progress", "Resolved"]);

const PRODUCT_BADGES = Object.freeze([
  "New Arrival",
  "Best Seller",
  "Hot Deal",
  "Recommended",
  "Limited Stock",
]);
const MAX_PRODUCT_BADGES = 3;
const MAX_PRODUCT_HIGHLIGHTS = 6;
const MAX_HIGHLIGHT_LENGTH = 60;
const MAX_SPEC_GROUPS_EXTRA = 0;

const BUSINESS_SETTINGS_KEY = "business-settings";
const MAX_OPENING_HOURS = 10;
const MAX_SOCIAL_LINKS = 8;
const MAX_INTERNAL_NOTES_LENGTH = 2000;
const MAX_ESTIMATED_QUANTITY = 1_000_000;

const DEFAULT_LOW_STOCK_THRESHOLD = 5;
const DEFAULT_PRODUCT_LIST_LIMIT = 12;
const DEFAULT_INVENTORY_LIST_LIMIT = 20;
const DEFAULT_INQUIRY_LIST_LIMIT = 20;
const MAX_PUBLIC_PRODUCT_LIST_LIMIT = 50;
const MAX_ADMIN_LIST_LIMIT = 100;
const MAX_FEATURED_PRODUCTS_LIMIT = 24;
const MAX_PRODUCT_IMAGES = 12;
const MAX_ADDITIONAL_SPECIFICATIONS = 30;
const MAX_LIST_PRICE = 1_000_000_000;
const MAX_STOCK_QUANTITY = 10_000_000;
const MAX_PRICE = 1_000_000_000;

module.exports = {
  BUSINESS_SETTINGS_KEY,
  CATEGORY_STATUSES,
  CATEGORY_TYPES,
  DEFAULT_INVENTORY_LIST_LIMIT,
  DEFAULT_INQUIRY_LIST_LIMIT,
  DEFAULT_LOW_STOCK_THRESHOLD,
  DEFAULT_PRODUCT_LIST_LIMIT,
  INQUIRY_STATUSES,
  INQUIRY_TYPES,
  INVENTORY_STOCK_STATUSES,
  MAX_ADDITIONAL_SPECIFICATIONS,
  MAX_ADMIN_LIST_LIMIT,
  MAX_ESTIMATED_QUANTITY,
  MAX_FEATURED_PRODUCTS_LIMIT,
  MAX_HIGHLIGHT_LENGTH,
  MAX_INTERNAL_NOTES_LENGTH,
  MAX_LIST_PRICE,
  MAX_OPENING_HOURS,
  MAX_PRICE,
  MAX_PRODUCT_BADGES,
  MAX_PRODUCT_HIGHLIGHTS,
  MAX_PRODUCT_IMAGES,
  MAX_PUBLIC_PRODUCT_LIST_LIMIT,
  MAX_SOCIAL_LINKS,
  MAX_STOCK_QUANTITY,
  PRODUCT_BADGES,
  PRODUCT_CONDITIONS,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
};
