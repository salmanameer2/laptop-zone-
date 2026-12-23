import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ChevronDown,
  RefreshCw,
  SearchX,
  SlidersHorizontal,
  WifiOff,
  X,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Button from "../common/Button";
import EmptyState from "../common/EmptyState";
import Pagination from "../common/Pagination";
import ProductCard from "./ProductCard";
import ProductFilters from "./ProductFilters";
import { fetchPublicCategories } from "../../services/categoryService";
import { fetchPublicProducts } from "../../services/productService";
import {
  CONDITION_OPTIONS,
  SORT_OPTIONS,
  TYPE_OPTIONS,
  getConditionLabel,
  getPriceRange,
  getTypeLabel,
} from "../../utils/productConfig";
import { buildWhatsAppUrl } from "../../utils/format";
import { PRODUCT_BADGES } from "../../utils/constants";

const FILTER_KEYS = [
  "q",
  "category",
  "type",
  "condition",
  "price",
  "brand",
  "stock",
  "sale",
  "badge",
  "page",
];

const SORT_VALUES = new Set(SORT_OPTIONS.map((option) => option.value));

function ProductGridSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading products"
      className="mt-5 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 xl:grid-cols-3"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-2xl border border-line bg-white p-3"
        >
          <div className="aspect-[5/4] rounded-xl bg-surface" />
          <div className="mt-3 h-2.5 w-1/3 rounded-full bg-surface" />
          <div className="mt-2 h-3.5 w-4/5 rounded-full bg-surface" />
          <div className="mt-2 h-2.5 w-3/5 rounded-full bg-surface" />
          <div className="mt-4 h-5 w-2/5 rounded-full bg-surface" />
          <div className="mt-3 h-4 w-1/2 rounded-full bg-surface" />
          <div className="mt-3 h-10 w-full rounded-full bg-surface" />
        </div>
      ))}
    </div>
  );
}

/**
 * Complete catalogue browser: URL-synced filters, search, sort, pagination
 * and empty/error states. Shared by /products, /laptops and /accessories.
 * Every result comes from the live public product API.
 */
export default function ProductListing({
  fixedType = null,
  quickFilter = null,
  pageSize = 9,
  emptyMessage = "Assalam o Alaikum Laptop Zone By JK! I couldn't find the product I need on your website. Can you help me find it?",
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const resultsTopRef = useRef(null);

  /* ------------------------------------------------------- read URL state */
  const rawQ = searchParams.get("q") ?? "";
  const q = rawQ.trim();

  const rawType = searchParams.get("type");
  const typeValue =
    fixedType ??
    (TYPE_OPTIONS.some((option) => option.value === rawType)
      ? rawType
      : "all");

  const category = (searchParams.get("category") ?? "").trim();

  const rawCondition = searchParams.get("condition") ?? "";
  const condition = CONDITION_OPTIONS.some(
    (option) => option.value === rawCondition,
  )
    ? rawCondition
    : "";

  const priceRange = getPriceRange(searchParams.get("price") ?? "");

  const rawBrand = (searchParams.get("brand") ?? "").trim();

  const inStock = searchParams.get("stock") === "in";
  const onSale = searchParams.get("sale") === "on";
  const rawBadge = searchParams.get("badge") ?? "";
  const badge = PRODUCT_BADGES.includes(rawBadge) ? rawBadge : "";

  const rawSort = searchParams.get("sort") ?? "";
  const sort = SORT_VALUES.has(rawSort) ? rawSort : "featured";

  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  /* ------------------------------------------------- URL update helpers */
  const updateParams = useCallback(
    (updates, { replace = false, resetPage = true } = {}) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          Object.entries(updates).forEach(([key, value]) => {
            if (value === null || value === undefined || value === "") {
              next.delete(key);
            } else {
              next.set(key, String(value));
            }
          });
          if (resetPage) next.delete("page");
          return next;
        },
        { replace },
      );
    },
    [setSearchParams],
  );

  const setQuery = useCallback(
    (value) => updateParams({ q: value || null }, { replace: true }),
    [updateParams],
  );

  /* --------------------------------------------- debounce the search term */
  const [debouncedQ, setDebouncedQ] = useState(q);

  useEffect(() => {
    if (q === debouncedQ) return undefined;
    const timer = window.setTimeout(() => setDebouncedQ(q), 300);
    return () => window.clearTimeout(timer);
  }, [q, debouncedQ]);

  /* ---------------------------------------------- public category options */
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    fetchPublicCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const categoryOptions = useMemo(() => {
    const list =
      typeValue === "all"
        ? categories
        : categories.filter((item) => item.type === typeValue);
    return list.map((item) => ({ value: item.slug, label: item.name }));
  }, [categories, typeValue]);

  /* ------------------------------------------------- dynamic brand options */
  const [brandOptions, setBrandOptions] = useState([]);

  useEffect(() => {
    let active = true;
    fetchPublicProducts({
      type: typeValue === "all" ? undefined : typeValue,
      limit: 50,
      sort: "name-asc",
    })
      .then((result) => {
        if (!active) return;
        const unique = new Set();
        result.items.forEach((product) => {
          const name = String(product.brand || "").trim();
          if (name) unique.add(name);
        });
        setBrandOptions([...unique].sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => {
        if (active) setBrandOptions([]);
      });
    return () => {
      active = false;
    };
  }, [typeValue]);

  const brand =
    brandOptions.find(
      (item) => rawBrand && item.toLowerCase() === rawBrand.toLowerCase(),
    ) || rawBrand;

  /* ---------------------------------------------------- fetch live products */
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: pageSize,
    total: 0,
    totalPages: 0,
  });
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    const params = {
      search: debouncedQ || undefined,
      type: typeValue === "all" ? undefined : typeValue,
      category: category || undefined,
      condition: condition || undefined,
      brand: brand || undefined,
      minPrice: priceRange ? priceRange.min : undefined,
      maxPrice:
        priceRange && Number.isFinite(priceRange.max)
          ? priceRange.max
          : undefined,
      inStock: inStock ? true : undefined,
      onSale: onSale ? true : undefined,
      badge: badge || undefined,
      sort,
      page: requestedPage,
      limit: pageSize,
    };

    // Reset loading state asynchronously so the effect body itself stays free
    // of synchronous state updates; the stale-request guard runs first.
    Promise.resolve()
      .then(() => {
        if (!active || requestId !== requestRef.current) return null;
        setStatus("loading");
        setError(null);
        setItems([]);
        return fetchPublicProducts(params);
      })
      .then((result) => {
        if (!result || !active || requestId !== requestRef.current) return;
        const nextPagination = result.pagination;
        setItems(result.items);
        setPagination(nextPagination);
        setStatus("success");

        // Keep the URL honest if the requested page is beyond the results.
        if (
          nextPagination.totalPages > 0 &&
          requestedPage > nextPagination.totalPages
        ) {
          updateParams(
            {
              page:
                nextPagination.totalPages > 1
                  ? nextPagination.totalPages
                  : null,
            },
            { replace: true, resetPage: false },
          );
        }
      })
      .catch((err) => {
        if (!active || requestId !== requestRef.current) return;
        setError({
          message: err?.message || "Unable to load products right now.",
          isServerUnavailable: Boolean(err?.isServerUnavailable),
        });
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [
    debouncedQ,
    typeValue,
    category,
    condition,
    brand,
    priceRange,
    inStock,
    onSale,
    badge,
    sort,
    requestedPage,
    pageSize,
    retryTick,
    updateParams,
  ]);

  const retry = useCallback(() => setRetryTick((tick) => tick + 1), []);

  /* --------------------------------------------------------- derived view */
  const total = pagination.total;
  const totalPages = pagination.totalPages;
  const currentPage =
    status === "success"
      ? pagination.page || requestedPage
      : requestedPage;
  const effectiveLimit = pagination.limit || pageSize;
  const startIndex = (currentPage - 1) * effectiveLimit;
  const showingFrom = total === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + effectiveLimit, total);

  /* ---------------------------------------------------------- URL setters */
  function setType(value) {
    if (fixedType) return;
    updateParams({
      type: value === "all" ? null : value,
      category: null,
      brand: null,
    });
  }

  function setCategory(value) {
    updateParams({ category: value || null });
  }

  function setCondition(value) {
    updateParams({ condition: value || null });
  }

  function setPrice(value) {
    updateParams({ price: value || null });
  }

  function setBrand(value) {
    updateParams({ brand: value || null });
  }

  function setInStock(value) {
    updateParams({ stock: value ? "in" : null });
  }

  function setOnSale(value) {
    updateParams({ sale: value ? "on" : null });
  }

  function setBadge(value) {
    updateParams({ badge: value || null });
  }

  function setSort(value) {
    updateParams({ sort: value === "featured" ? null : value });
  }

  function clearAllFilters() {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      FILTER_KEYS.forEach((key) => next.delete(key));
      return next;
    });
  }

  function goToPage(pageNumber) {
    updateParams(
      { page: pageNumber > 1 ? pageNumber : null },
      { resetPage: false },
    );
    resultsTopRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  /* ----------------------------------------------------------- quick pills */
  const quickKey = quickFilter?.key;
  const quickValue =
    quickKey === "condition"
      ? condition || "all"
      : quickKey === "type"
        ? typeValue
        : "all";

  function handleQuickFilter(value) {
    if (quickKey === "type") setType(value);
    if (quickKey === "condition") setCondition(value === "all" ? "" : value);
  }

  /* ---------------------------------------------------------- active chips */
  const activeChips = [];
  if (q) {
    activeChips.push({
      key: "q",
      label: `Search: “${q}”`,
      onRemove: () => updateParams({ q: null }),
    });
  }
  if (!fixedType && typeValue !== "all") {
    activeChips.push({
      key: "type",
      label: `Type: ${getTypeLabel(typeValue)}`,
      onRemove: () => updateParams({ type: null }),
    });
  }
  if (category) {
    const categoryName =
      categories.find((item) => item.slug === category)?.name || category;
    activeChips.push({
      key: "category",
      label: `Category: ${categoryName}`,
      onRemove: () => updateParams({ category: null }),
    });
  }
  if (condition) {
    activeChips.push({
      key: "condition",
      label: `Condition: ${getConditionLabel(condition)}`,
      onRemove: () => updateParams({ condition: null }),
    });
  }
  if (priceRange) {
    activeChips.push({
      key: "price",
      label: `Price: ${priceRange.label}`,
      onRemove: () => updateParams({ price: null }),
    });
  }
  if (rawBrand) {
    activeChips.push({
      key: "brand",
      label: `Brand: ${rawBrand}`,
      onRemove: () => updateParams({ brand: null }),
    });
  }
  if (inStock) {
    activeChips.push({
      key: "stock",
      label: "In stock only",
      onRemove: () => updateParams({ stock: null }),
    });
  }
  if (onSale) {
    activeChips.push({
      key: "sale",
      label: "On sale only",
      onRemove: () => updateParams({ sale: null }),
    });
  }
  if (badge) {
    activeChips.push({
      key: "badge",
      label: `Badge: ${badge}`,
      onRemove: () => updateParams({ badge: null }),
    });
  }

  const filterProps = {
    q: rawQ,
    onQueryChange: setQuery,
    showTypeFilter: !fixedType && quickKey !== "type",
    typeValue,
    onTypeChange: setType,
    categoryOptions,
    category,
    onCategoryChange: setCategory,
    showConditionFilter: fixedType !== "accessory" && quickKey !== "condition",
    condition,
    onConditionChange: setCondition,
    price: priceRange?.key ?? "",
    onPriceChange: setPrice,
    brandOptions,
    brand: rawBrand,
    onBrandChange: setBrand,
    inStock,
    onInStockChange: setInStock,
    onSale,
    onOnSaleChange: setOnSale,
    badge,
    onBadgeChange: setBadge,
    activeCount: activeChips.length,
    onClearAll: clearAllFilters,
  };

  const hasActiveFilters = activeChips.length > 0 || typeValue !== "all";

  return (
    <div className="container-x py-8 sm:py-10">
      {/* Optional quick filter pills (All / Laptops / Accessories or conditions) */}
      {quickFilter && (
        <div
          role="group"
          aria-label={quickFilter.label}
          className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {quickFilter.options.map((option) => {
            const active = quickValue === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => handleQuickFilter(option.value)}
                className={`h-10 shrink-0 rounded-full px-5 text-[12px] font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 ${
                  active
                    ? "bg-dark text-white shadow-[0_10px_22px_-12px_rgba(13,21,34,0.85)]"
                    : "border border-line bg-white text-ink-600 hover:border-brand/25 hover:bg-brand-light hover:text-brand"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      <div
        className={`grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)] xl:gap-7 ${
          quickFilter ? "mt-6" : ""
        }`}
      >
        {/* Desktop sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1">
            <ProductFilters idPrefix="desktop-filters" {...filterProps} />
          </div>
        </aside>

        {/* Results */}
        <div ref={resultsTopRef} className="min-w-0 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((open) => !open)}
                aria-expanded={mobileFiltersOpen}
                aria-controls="mobile-filters-panel"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-[12px] font-bold text-ink transition-colors hover:border-brand/30 hover:text-brand lg:hidden"
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                Filters
                {activeChips.length > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-brand text-[10px] font-bold text-white">
                    {activeChips.length}
                  </span>
                )}
                <ChevronDown
                  className={`size-3.5 transition-transform duration-200 ${
                    mobileFiltersOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              <p className="text-[12px] font-medium text-ink-500" aria-live="polite">
                {status === "loading" ? (
                  "Loading products…"
                ) : status === "error" ? (
                  "Products unavailable"
                ) : (
                  <>
                    Showing{" "}
                    <span className="font-bold text-ink">
                      {showingFrom}–{showingTo}
                    </span>{" "}
                    of <span className="font-bold text-ink">{total}</span>{" "}
                    {total === 1 ? "product" : "products"}
                    {q && (
                      <>
                        {" "}
                        for{" "}
                        <span className="font-semibold text-ink">
                          “{q}”
                        </span>
                      </>
                    )}
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="listing-sort"
                className="text-[11px] font-semibold text-ink-500"
              >
                Sort by
              </label>
              <select
                id="listing-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="field h-10 w-auto min-w-[150px] cursor-pointer py-0 pr-8 text-[12px] font-semibold"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mobile filters */}
          {mobileFiltersOpen && (
            <div id="mobile-filters-panel" className="mt-4 lg:hidden">
              <ProductFilters idPrefix="mobile-filters" {...filterProps} />
            </div>
          )}

          {/* Active filter chips */}
          {activeChips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand-light py-1.5 pl-3 pr-2 text-[11px] font-bold text-brand transition-colors hover:border-brand/40 hover:bg-brand hover:text-white"
                >
                  {chip.label}
                  <span className="grid size-4 place-items-center rounded-full bg-white/70 text-brand transition-colors group-hover:bg-white/25 group-hover:text-white">
                    <X className="size-2.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span className="sr-only">Remove filter</span>
                </button>
              ))}
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-1 text-[11.5px] font-bold text-ink-500 underline decoration-ink-400/40 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/40"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Grid / loading / error / empty state */}
          {status === "loading" && <ProductGridSkeleton />}

          {status === "error" && (
            <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-white text-ink-400 shadow-soft">
                {error?.isServerUnavailable ? (
                  <WifiOff className="size-6" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="size-6" aria-hidden="true" />
                )}
              </span>
              <h3 className="mt-4 text-base font-bold tracking-[-0.01em] text-ink">
                {error?.isServerUnavailable
                  ? "Server is unavailable"
                  : "Products could not be loaded"}
              </h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-500">
                {error?.message ||
                  "Please check your connection and try again."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button onClick={retry}>
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Try again
                </Button>
                <Button
                  variant="outline"
                  href={buildWhatsAppUrl(emptyMessage)}
                  external
                >
                  <FaWhatsapp
                    className="size-4 text-whatsapp-dark"
                    aria-hidden="true"
                  />
                  Ask on WhatsApp
                </Button>
              </div>
            </div>
          )}

          {status === "success" && items.length > 0 && (
            <div
              key={`${currentPage}-${sort}-${typeValue}-${category}-${condition}-${rawBrand}-${priceRange?.key ?? ""}-${inStock}-${onSale}-${badge}-${debouncedQ}`}
              className="animate-fade-in mt-5 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 xl:grid-cols-3"
            >
              {items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {status === "success" && items.length === 0 && (
            <EmptyState
              icon={SearchX}
              title={
                hasActiveFilters
                  ? "No products match your filters"
                  : "No products listed yet"
              }
              description={
                hasActiveFilters
                  ? "Try removing a filter or searching for a different model. New stock arrives weekly — message us and we'll help you find the right option."
                  : "New stock arrives weekly. Message us on WhatsApp and we'll help you find the right laptop or accessory."
              }
              className="mt-5"
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {hasActiveFilters && (
                    <Button onClick={clearAllFilters}>Clear all filters</Button>
                  )}
                  <Button
                    variant="outline"
                    href={buildWhatsAppUrl(emptyMessage)}
                    external
                  >
                    <FaWhatsapp
                      className="size-4 text-whatsapp-dark"
                      aria-hidden="true"
                    />
                    Ask on WhatsApp
                  </Button>
                </div>
              }
            />
          )}

          {status === "success" && items.length > 0 && (
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onPageChange={goToPage}
              className="mt-8"
            />
          )}
        </div>
      </div>
    </div>
  );
}
