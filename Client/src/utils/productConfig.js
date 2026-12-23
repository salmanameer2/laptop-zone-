// Shared option lists and helpers for the product listing filters.

export const PRICE_RANGES = [
  { key: "under-50k", label: "Under PKR 50,000", shortLabel: "Under PKR 50,000", min: 0, max: 50000 },
  { key: "50k-150k", label: "PKR 50,000 – 150,000", shortLabel: "PKR 50,000 – 150,000", min: 50000, max: 150000 },
  { key: "150k-250k", label: "PKR 150,000 – 250,000", shortLabel: "PKR 150,000 – 250,000", min: 150000, max: 250000 },
  { key: "above-250k", label: "Above PKR 250,000", shortLabel: "Above PKR 250,000", min: 250000, max: Infinity },
];

export const TYPE_OPTIONS = [
  { value: "laptop", label: "Laptops" },
  { value: "accessory", label: "Accessories" },
];

export const CONDITION_OPTIONS = [
  { value: "new", label: "New" },
  { value: "used", label: "Used" },
  { value: "refurbished", label: "Refurbished" },
];

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "newest", label: "Newest Arrivals" },
  { value: "name-asc", label: "Name: A to Z" },
];

export function getPriceRange(key) {
  return PRICE_RANGES.find((range) => range.key === key) || null;
}

export function getConditionLabel(value) {
  return (
    CONDITION_OPTIONS.find((option) => option.value === value)?.label || ""
  );
}

export function getTypeLabel(value) {
  return TYPE_OPTIONS.find((option) => option.value === value)?.label || "";
}
