import { LOW_STOCK_THRESHOLD, WHATSAPP_MESSAGES } from "./constants";
import { getBusiness } from "./business";

// Re-exported so layout components can import helpers and messages together.
export { WHATSAPP_MESSAGES } from "./constants";

/** Format a number with Pakistani/English grouping, e.g. 289000 -> "289,000". */
export function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return new Intl.NumberFormat("en-PK").format(number);
}

/** Full price label, e.g. "PKR 289,000". */
export function formatPKR(value) {
  return `PKR ${formatNumber(value)}`;
}

/** Discount percentage for optional "was" prices. Returns 0 when not applicable. */
export function getDiscountPercent(price, oldPrice) {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

/** Build a WhatsApp chat link with a pre-filled message. */
export function buildWhatsAppUrl(message = WHATSAPP_MESSAGES.general) {
  const business = getBusiness();
  return `https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function productWhatsAppUrl(product) {
  return buildWhatsAppUrl(WHATSAPP_MESSAGES.product(product));
}

export function wholesaleWhatsAppUrl(product) {
  return buildWhatsAppUrl(
    product
      ? WHATSAPP_MESSAGES.wholesaleProduct(product)
      : WHATSAPP_MESSAGES.wholesale,
  );
}

/**
 * Availability info. The public product API never exposes stock counts, so
 * when `stock` is missing/null we show an honest "confirm on WhatsApp" label
 * instead of inventing an in-stock or out-of-stock claim.
 */
export function getStockInfo(stock) {
  if (stock === null || stock === undefined || stock === "") {
    return {
      key: "confirm",
      label: "Confirm availability on WhatsApp",
      dotClass: "bg-brand",
      textClass: "text-ink-500",
    };
  }

  const quantity = Number(stock) || 0;

  if (quantity <= 0) {
    return {
      key: "out",
      label: "Out of Stock",
      dotClass: "bg-danger",
      textClass: "text-danger",
    };
  }

  if (quantity <= LOW_STOCK_THRESHOLD) {
    return {
      key: "low",
      label: `Only ${quantity} left`,
      dotClass: "bg-warning",
      textClass: "text-warning",
    };
  }

  return {
    key: "in",
    label: "In Stock",
    dotClass: "bg-success",
    textClass: "text-success",
  };
}

const CONDITION_LABELS = {
  new: "New",
  used: "Used",
  refurbished: "Refurbished",
};

export function getConditionLabel(condition) {
  return CONDITION_LABELS[condition] || "New";
}
