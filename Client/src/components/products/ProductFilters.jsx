import { Check, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import {
  CONDITION_OPTIONS,
  PRICE_RANGES,
  TYPE_OPTIONS,
} from "../../utils/productConfig";
import { PRODUCT_BADGES } from "../../utils/constants";

function GroupTitle({ children }) {
  return (
    <h3 className="mb-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-ink-400">
      {children}
    </h3>
  );
}

function OptionList({ options, value, onChange, name }) {
  return (
    <div role="group" aria-label={name} className="space-y-0.5">
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value ?? "all"}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-[7px] text-left text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${
              active
                ? "bg-brand-light text-brand"
                : "text-ink-600 hover:bg-surface hover:text-ink"
            }`}
          >
            <span className="min-w-0 truncate">{option.label}</span>
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full transition-colors ${
                active ? "bg-brand" : "bg-transparent"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}

/**
 * Filter panel shared by the desktop sidebar and the mobile collapsible
 * panel. All state lives in ProductListing and is synced with the URL.
 */
export default function ProductFilters({
  idPrefix = "filters",
  q,
  onQueryChange,
  showTypeFilter,
  typeValue,
  onTypeChange,
  categoryOptions,
  category,
  onCategoryChange,
  showConditionFilter,
  condition,
  onConditionChange,
  price,
  onPriceChange,
  brandOptions,
  brand,
  onBrandChange,
  inStock,
  onInStockChange,
  onSale = false,
  onOnSaleChange,
  badge = "",
  onBadgeChange,
  activeCount,
  onClearAll,
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-[13px] font-extrabold tracking-[-0.01em] text-ink">
          <SlidersHorizontal className="size-3.5 text-brand" aria-hidden="true" />
          Filters
        </h2>
        {activeCount > 0 && (
          <span className="rounded-full bg-brand-light px-2.5 py-1 text-[10px] font-bold text-brand">
            {activeCount} active
          </span>
        )}
      </div>

      {/* Search */}
      <div className="mt-4">
        <label
          htmlFor={`${idPrefix}-search`}
          className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-ink-400"
        >
          Search
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          />
          <input
            id={`${idPrefix}-search`}
            type="search"
            value={q}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Name, brand or model..."
            className="field pl-9"
          />
        </div>
      </div>

      {/* Type */}
      {showTypeFilter && (
        <div className="mt-4 border-t border-line pt-4">
          <GroupTitle>Product Type</GroupTitle>
          <OptionList
            name="Product type"
            value={typeValue}
            onChange={onTypeChange}
            options={[
              { value: "all", label: "All Products" },
              ...TYPE_OPTIONS,
            ]}
          />
        </div>
      )}

      {/* Category */}
      <div className="mt-4 border-t border-line pt-4">
        <GroupTitle>Category</GroupTitle>
        <OptionList
          name="Category"
          value={category}
          onChange={onCategoryChange}
          options={[
            { value: "", label: "All Categories" },
            ...categoryOptions.map((item) => ({
              value: item.value,
              label: item.label,
            })),
          ]}
        />
      </div>

      {/* Condition */}
      {showConditionFilter && (
        <div className="mt-4 border-t border-line pt-4">
          <GroupTitle>Condition</GroupTitle>
          <OptionList
            name="Condition"
            value={condition}
            onChange={onConditionChange}
            options={[
              { value: "", label: "Any Condition" },
              ...CONDITION_OPTIONS,
            ]}
          />
        </div>
      )}

      {/* Price */}
      <div className="mt-4 border-t border-line pt-4">
        <GroupTitle>Price Range</GroupTitle>
        <OptionList
          name="Price range"
          value={price}
          onChange={onPriceChange}
          options={[
            { value: "", label: "Any Price" },
            ...PRICE_RANGES.map((range) => ({
              value: range.key,
              label: range.label,
            })),
          ]}
        />
      </div>

      {/* Brand */}
      {brandOptions.length > 1 && (
        <div className="mt-4 border-t border-line pt-4">
          <GroupTitle>Brand</GroupTitle>
          <OptionList
            name="Brand"
            value={brand}
            onChange={onBrandChange}
            options={[
              { value: "", label: "All Brands" },
              ...brandOptions.map((item) => ({
                value: item,
                label: item,
              })),
            ]}
          />
        </div>
      )}

      {/* Deals & badges */}
      <div className="mt-4 border-t border-line pt-4">
        <GroupTitle>Deals &amp; Badges</GroupTitle>
        <button
          type="button"
          role="checkbox"
          aria-checked={onSale}
          onClick={() => onOnSaleChange?.(!onSale)}
          className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left text-[12px] font-semibold text-ink-700 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <span
            aria-hidden="true"
            className={`grid size-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors ${
              onSale
                ? "border-brand bg-brand text-white"
                : "border-ink-400/60 bg-white text-transparent"
            }`}
          >
            <Check className="size-3" strokeWidth={3} />
          </span>
          On sale only
        </button>
        <div className="mt-1.5">
          <OptionList
            name="Product badge"
            value={badge}
            onChange={(value) => onBadgeChange?.(value)}
            options={[
              { value: "", label: "Any badge" },
              ...PRODUCT_BADGES.map((label) => ({ value: label, label })),
            ]}
          />
        </div>
      </div>

      {/* Availability */}
      <div className="mt-4 border-t border-line pt-4">
        <button
          type="button"
          role="checkbox"
          aria-checked={inStock}
          onClick={() => onInStockChange(!inStock)}
          className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1 text-left text-[12px] font-semibold text-ink-700 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <span
            aria-hidden="true"
            className={`grid size-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors ${
              inStock
                ? "border-brand bg-brand text-white"
                : "border-ink-400/60 bg-white text-transparent"
            }`}
          >
            <Check className="size-3" strokeWidth={3} />
          </span>
          In stock only
        </button>
      </div>

      {activeCount > 0 && (
        <button
          type="button"
          onClick={onClearAll}
          className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface text-[12px] font-bold text-ink-700 transition-colors hover:border-ink/20 hover:bg-white hover:text-ink"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Clear all filters
        </button>
      )}
    </div>
  );
}
