import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  Loader2,
  Minus,
  PackageCheck,
  PackageX,
  PencilLine,
  Plus,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import StatCard from "../../components/admin/StatCard";
import AdminSearchInput from "../../components/admin/AdminSearchInput";
import AdminSelect from "../../components/admin/AdminSelect";
import AdminModal from "../../components/admin/AdminModal";
import StatusBadge from "../../components/admin/StatusBadge";
import Notice from "../../components/admin/Notice";
import { TableWrap, Th, Td } from "../../components/admin/AdminTable";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import BarList from "../../components/admin/BarList";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";
import { fetchAdminCategories } from "../../services/categoryService";
import {
  adjustInventory,
  fetchAllInventory,
  fetchInventory,
  setInventory,
} from "../../services/inventoryService";
import {
  handleImageError,
  STOCK_LEVEL_LABEL,
} from "../../utils/admin";
import { notifyAdminDataChanged } from "../../utils/adminEvents";
import {
  formatPKRCompact,
  INVENTORY_PER_PAGE,
} from "../../utils/adminConfig";
import { formatPKR } from "../../utils/format";

const CARD =
  "rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]";

const MAX_STOCK = 10000000;

const STOCK_FILTERS = [
  { value: "all", label: "All stock levels" },
  { value: "in", label: "In stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];

// Only sort keys accepted by the inventory API.
const SORT_OPTIONS = [
  { value: "stock-asc", label: "Sort: Stock low → high" },
  { value: "stock-desc", label: "Sort: Stock high → low" },
  { value: "updated", label: "Sort: Recently updated" },
  { value: "newest", label: "Sort: Newest first" },
];

const INITIAL_FILTERS = {
  query: "",
  stock: "all",
  category: "all",
  sort: "stock-asc",
};

const BAR_COLORS = {
  in: "bg-emerald-500",
  low: "bg-amber-400",
  out: "bg-rose-500",
};

function levelForQuantity(quantity, threshold) {
  const safeQuantity = Number(quantity) || 0;
  const safeThreshold = Number(threshold) || 0;
  if (safeQuantity <= 0) return "out";
  if (safeQuantity <= safeThreshold) return "low";
  return "in";
}

/* ------------------------------------------------------- adjust stock modal */

const ADJUST_MODES = [
  { value: "set", label: "Set quantity" },
  { value: "increase", label: "Add stock" },
  { value: "decrease", label: "Remove stock" },
];

function StockAdjustModal({ item, onClose, onSubmit }) {
  const [mode, setMode] = useState("set");
  const [amount, setAmount] = useState(String(item.quantity));
  const [thresholdInput, setThresholdInput] = useState(
    String(item.lowStockThreshold),
  );
  const [error, setError] = useState("");
  const [thresholdError, setThresholdError] = useState("");
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const parsed = Number(amount);
  const isWhole = amount !== "" && Number.isInteger(parsed);
  const parsedThreshold = Number(thresholdInput);
  const thresholdIsWhole =
    thresholdInput !== "" &&
    Number.isInteger(parsedThreshold) &&
    parsedThreshold >= 0 &&
    parsedThreshold <= MAX_STOCK;

  let preview = item.quantity;
  if (isWhole) {
    if (mode === "set") preview = parsed;
    else if (mode === "increase") preview = item.quantity + parsed;
    else preview = item.quantity - parsed;
  }
  const validPreview = isWhole && preview >= 0;
  const previewLevel = levelForQuantity(
    Math.max(preview, 0),
    thresholdIsWhole ? parsedThreshold : item.lowStockThreshold,
  );

  function switchMode(nextMode) {
    if (saving || nextMode === mode) return;
    setMode(nextMode);
    setAmount(nextMode === "set" ? String(item.quantity) : "");
    setError("");
    setServerError("");
  }

  function changeAmount(nextValue) {
    setAmount(nextValue);
    if (error) setError("");
    if (serverError) setServerError("");
  }

  function changeThreshold(nextValue) {
    setThresholdInput(nextValue);
    if (thresholdError) setThresholdError("");
    if (serverError) setServerError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setServerError("");
    setThresholdError("");

    if (thresholdInput === "" || Number.isNaN(parsedThreshold)) {
      setThresholdError("Enter a low-stock threshold.");
      return;
    }
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setThresholdError("Threshold must be a whole number of 0 or more.");
      return;
    }
    if (parsedThreshold > MAX_STOCK) {
      setThresholdError(
        `Threshold cannot exceed ${MAX_STOCK.toLocaleString("en-US")} units.`,
      );
      return;
    }

    if (amount === "" || Number.isNaN(parsed)) {
      setError("Enter a stock quantity.");
      return;
    }
    if (!Number.isInteger(parsed)) {
      setError("Stock must be a whole number.");
      return;
    }
    if (mode === "set") {
      if (parsed < 0) {
        setError("Stock cannot be negative.");
        return;
      }
      if (parsed > MAX_STOCK) {
        setError(`Stock cannot exceed ${MAX_STOCK.toLocaleString("en-US")} units.`);
        return;
      }
    } else {
      if (parsed <= 0) {
        setError(
          mode === "increase"
            ? "Enter how many units to add (greater than 0)."
            : "Enter how many units to remove (greater than 0).",
        );
        return;
      }
      if (mode === "decrease" && parsed > item.quantity) {
        setError(
          `Cannot remove ${parsed} units — only ${item.quantity} unit${
            item.quantity === 1 ? "" : "s"
          } available.`,
        );
        return;
      }
      if (preview > MAX_STOCK) {
        setError(`Stock cannot exceed ${MAX_STOCK.toLocaleString("en-US")} units.`);
        return;
      }
    }

    setError("");
    setSaving(true);
    Promise.resolve(
      onSubmit({
        mode,
        amount: parsed,
        lowStockThreshold: parsedThreshold,
      }),
    )
      .catch((submitError) => {
        setServerError(
          submitError?.message ||
            "The stock adjustment could not be saved. Please try again.",
        );
      })
      .finally(() => {
        setSaving(false);
      });
  }

  const submitLabel =
    mode === "set"
      ? "Save Quantity"
      : mode === "increase"
        ? "Add Stock"
        : "Remove Stock";

  return (
    <AdminModal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Adjust Stock"
      description={item.product.name}
      size="sm"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            shape="rounded"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <button
            type="submit"
            form="stock-adjust-form"
            disabled={saving}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-55"
          >
            {saving && (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            )}
            {saving ? "Saving…" : submitLabel}
          </button>
        </>
      }
    >
      <form
        id="stock-adjust-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface/60 p-3">
          <img
            src={item.product.image || "/images/hero-laptop.jpg"}
            onError={handleImageError()}
            alt=""
            className="size-12 shrink-0 rounded-[10px] border border-line bg-white object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold text-ink">
              {item.product.name}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-ink-500">
              {item.product.sku}
              {item.product.brand ? ` · ${item.product.brand}` : ""}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">
              Current
            </p>
            <p className="text-[15px] font-extrabold text-ink">
              {item.quantity}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Adjustment type"
          className="grid grid-cols-3 gap-2"
        >
          {ADJUST_MODES.map((option) => {
            const active = mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                disabled={saving}
                onClick={() => switchMode(option.value)}
                className={`h-10 rounded-xl border text-[11.5px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-55 ${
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

        <div>
          <label htmlFor="stock-quantity" className="field-label">
            {mode === "set"
              ? "New stock quantity"
              : mode === "increase"
                ? "Units to add"
                : "Units to remove"}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeAmount(String(Math.max(0, (isWhole ? parsed : 0) - 1)))}
              aria-label="Decrease quantity by 1"
              disabled={saving || mode !== "set" || !isWhole || parsed <= 0}
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink-700 transition-colors hover:border-brand/30 hover:text-brand disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <input
              id="stock-quantity"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={amount}
              onChange={(event) => changeAmount(event.target.value)}
              placeholder={mode === "set" ? "e.g. 10" : "e.g. 5"}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "stock-quantity-error" : "stock-preview"}
              className={`field h-11 text-center text-[15px] font-extrabold ${
                error ? "border-danger" : ""
              }`}
            />
            <button
              type="button"
              onClick={() => changeAmount(String((isWhole ? parsed : 0) + 1))}
              aria-label="Increase quantity by 1"
              disabled={saving || mode !== "set" || !isWhole || parsed < 0}
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink-700 transition-colors hover:border-brand/30 hover:text-brand disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
          {error ? (
            <p
              id="stock-quantity-error"
              role="alert"
              className="mt-1.5 text-[11px] font-medium text-danger"
            >
              {error}
            </p>
          ) : (
            <p id="stock-preview" className="mt-1.5 text-[11px] text-ink-500">
              {mode === "set"
                ? "This replaces the current stock quantity."
                : mode === "increase"
                  ? `Adds units on top of the current ${item.quantity} unit${
                      item.quantity === 1 ? "" : "s"
                    }.`
                  : `Removes units from the current ${item.quantity} unit${
                      item.quantity === 1 ? "" : "s"
                    }.`}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-3">
          <span className="text-[11.5px] font-semibold text-ink-500">
            New stock level
          </span>
          <span className="flex items-center gap-2 text-[12px] font-extrabold text-ink">
            {validPreview
              ? `${preview} unit${preview === 1 ? "" : "s"}`
              : "—"}
            <StatusBadge kind="stock" value={previewLevel} />
          </span>
        </div>

        <div>
          <label htmlFor="stock-threshold" className="field-label">
            Low-stock threshold
          </label>
          <input
            id="stock-threshold"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={thresholdInput}
            onChange={(event) => changeThreshold(event.target.value)}
            disabled={saving}
            aria-invalid={Boolean(thresholdError)}
            aria-describedby={
              thresholdError ? "stock-threshold-error" : "stock-threshold-hint"
            }
            className={`field h-11 text-[13px] font-bold ${
              thresholdError ? "border-danger" : ""
            }`}
          />
          {thresholdError ? (
            <p
              id="stock-threshold-error"
              role="alert"
              className="mt-1.5 text-[11px] font-medium text-danger"
            >
              {thresholdError}
            </p>
          ) : (
            <p
              id="stock-threshold-hint"
              className="mt-1.5 text-[11px] leading-snug text-ink-500"
            >
              At or below this quantity (currently{" "}
              <span className="font-bold text-ink-600">
                {item.lowStockThreshold} unit
                {item.lowStockThreshold === 1 ? "" : "s"}
              </span>
              ) the product is flagged as low stock; 0 units is always out of
              stock.
            </p>
          )}
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12px] font-semibold text-rose-800"
          >
            {serverError}
          </div>
        )}
      </form>
    </AdminModal>
  );
}

function computeSummary(items) {
  return items.reduce(
    (acc, item) => {
      acc.totalRecords += 1;
      acc.totalUnits += item.quantity;
      acc.totalValue += item.stockValue;
      if (item.stockLevel === "out") {
        acc.outCount += 1;
      } else if (item.stockLevel === "low") {
        acc.lowCount += 1;
        acc.lowUnits += item.quantity;
      } else {
        acc.inCount += 1;
        acc.inUnits += item.quantity;
      }
      return acc;
    },
    {
      totalRecords: 0,
      totalUnits: 0,
      totalValue: 0,
      inCount: 0,
      inUnits: 0,
      lowCount: 0,
      lowUnits: 0,
      outCount: 0,
    },
  );
}

/* -------------------------------------------------------------------- page */

/** Inventory overview backed by the live inventory API. */
export default function AdminInventory() {
  usePageTitle("Admin · Inventory");

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState(null);
  const [adjusting, setAdjusting] = useState(null);

  // Summary + category filter options.
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(null);
  const [summaryTick, setSummaryTick] = useState(0);

  // Paged inventory list.
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [listTick, setListTick] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(filters.query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.query]);

  // Overview totals + categories (categories also power the filter select).
  useEffect(() => {
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setSummaryLoading(true);
        setSummaryError(null);
        return Promise.all([fetchAllInventory(), fetchAdminCategories()]);
      })
      .then((result) => {
        if (!result || !active) return;
        const [allInventory, categoryList] = result;
        setSummary(computeSummary(allInventory.items));
        setCategories(categoryList);
      })
      .catch((error) => {
        if (active) setSummaryError(error);
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [summaryTick]);

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    async function load() {
      setListLoading(true);
      setListError(null);
      try {
        const result = await fetchInventory({
          search: debouncedQuery || undefined,
          stockStatus: filters.stock !== "all" ? filters.stock : undefined,
          category: filters.category !== "all" ? filters.category : undefined,
          sort: filters.sort,
          page,
          limit: INVENTORY_PER_PAGE,
        });
        if (!active || requestId !== requestRef.current) return;

        const pages = result.pagination.totalPages;
        if (pages === 0 && page > 1) {
          setPage(1);
          return;
        }
        if (pages > 0 && page > pages) {
          setPage(pages);
          return;
        }

        setItems(result.items);
        setTotal(result.pagination.total);
        setTotalPages(pages);
      } catch (error) {
        if (!active || requestId !== requestRef.current) return;
        setItems([]);
        setTotal(0);
        setTotalPages(0);
        setListError(error);
      } finally {
        if (active && requestId === requestRef.current) {
          setListLoading(false);
        }
      }
    }

    Promise.resolve().then(() => {
      if (!active || requestId !== requestRef.current) return null;
      return load();
    });
    return () => {
      active = false;
    };
  }, [
    debouncedQuery,
    filters.category,
    filters.sort,
    filters.stock,
    page,
    listTick,
  ]);

  const refreshAll = useCallback(() => {
    setListTick((value) => value + 1);
    setSummaryTick((value) => value + 1);
  }, []);

  function updateFilter(key, value) {
    const safeValue = key === "query" ? value.slice(0, 100) : value;
    setFilters((current) => ({ ...current, [key]: safeValue }));
    setPage(1);
  }

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setDebouncedQuery("");
    setPage(1);
  }, []);

  const hasFilters =
    Boolean(filters.query.trim()) ||
    filters.stock !== "all" ||
    filters.category !== "all";
  const activeFilterCount =
    (filters.query.trim() ? 1 : 0) +
    (filters.stock !== "all" ? 1 : 0) +
    (filters.category !== "all" ? 1 : 0);

  async function handleSaveStock({ mode, amount, lowStockThreshold }) {
    if (!adjusting) return;
    const target = adjusting;
    const previousQuantity = target.quantity;
    const thresholdChanged = lowStockThreshold !== target.lowStockThreshold;

    if (mode === "set") {
      const updates = { quantity: amount };
      if (thresholdChanged) updates.lowStockThreshold = lowStockThreshold;
      await setInventory(target.productId, updates);
    } else {
      await adjustInventory(target.productId, {
        action: mode === "increase" ? "increase" : "decrease",
        amount,
      });
      if (thresholdChanged) {
        await setInventory(target.productId, { lowStockThreshold });
      }
    }

    const newQuantity =
      mode === "set"
        ? amount
        : mode === "increase"
          ? previousQuantity + amount
          : previousQuantity - amount;

    setNotice({
      tone: "success",
      message: `Stock for "${target.product.name}" was updated from ${previousQuantity} to ${newQuantity} unit${
        newQuantity === 1 ? "" : "s"
      }.${
        thresholdChanged
          ? ` Low-stock threshold is now ${lowStockThreshold} unit${
              lowStockThreshold === 1 ? "" : "s"
            }.`
          : ""
      }`,
    });
    setAdjusting(null);
    notifyAdminDataChanged();
    refreshAll();
  }

  const startIndex = (Math.max(page, 1) - 1) * INVENTORY_PER_PAGE;

  return (
    <>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Inventory"
        description="Monitor available quantity across the catalogue and restock products before they sell out. Stock adjustments are saved to the live catalogue immediately."
        actions={
          <Button to="/admin/products" variant="outline" shape="rounded" size="md">
            <ArrowUpRight className="size-4" aria-hidden="true" />
            Manage Products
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

      {/* Overview cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Units On Hand"
          value={summary ? summary.totalUnits : "…"}
          hint={
            summary
              ? `${summary.totalRecords} inventory record${
                  summary.totalRecords === 1 ? "" : "s"
                } tracked`
              : "Loading stock summary…"
          }
          icon={Boxes}
          tone="blue"
        />
        <StatCard
          label="Retail Stock Value"
          value={summary ? formatPKRCompact(summary.totalValue) : "…"}
          hint="Quantity × retail price across live inventory"
          icon={CircleDollarSign}
          tone="violet"
        />
        <StatCard
          label="Low Stock"
          value={summary ? summary.lowCount : "…"}
          hint={
            summary
              ? `${summary.lowUnits} unit${
                  summary.lowUnits === 1 ? "" : "s"
                } left across these products`
              : "Loading stock summary…"
          }
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          label="Out of Stock"
          value={summary ? summary.outCount : "…"}
          hint="Products with zero units available"
          icon={PackageX}
          tone="rose"
        />
      </div>

      {/* Stock distribution overview */}
      <section className={`${CARD} mt-5`} aria-labelledby="inv-overview">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="inv-overview"
              className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
            >
              Stock Health
            </h2>
            <p className="mt-0.5 text-[11.5px] text-ink-500">
              In stock = above each product&apos;s low-stock threshold · Low
              stock = at or below threshold · Out of stock = 0 units
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                updateFilter("stock", "low");
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-amber-700 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <AlertTriangle className="size-3" aria-hidden="true" />
              Show low stock ({summary ? summary.lowCount : "…"})
            </button>
            <button
              type="button"
              onClick={() => {
                updateFilter("stock", "out");
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <PackageX className="size-3" aria-hidden="true" />
              Show out of stock ({summary ? summary.outCount : "…"})
            </button>
          </div>
        </div>

        {summaryError ? (
          <div
            role="alert"
            className="mt-5 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12px] font-semibold text-rose-800 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>
              Stock overview could not be loaded:{" "}
              {summaryError.message || "Please try again."}
            </span>
            <button
              type="button"
              onClick={() => setSummaryTick((value) => value + 1)}
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              Retry overview
            </button>
          </div>
        ) : summaryLoading && !summary ? (
          <div className="mt-5 grid animate-pulse grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <div key={key} className="space-y-2">
                <div className="h-3 w-2/3 rounded-full bg-surface" />
                <div className="h-2 w-full rounded-full bg-surface" />
              </div>
            ))}
          </div>
        ) : summary ? (
          <>
            <div className="mt-5 grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-3">
              <BarList
                data={[
                  {
                    label: "In stock products",
                    value: summary.inCount,
                    hint: `${summary.inUnits} units`,
                    colorClass: BAR_COLORS.in,
                  },
                ]}
              />
              <BarList
                data={[
                  {
                    label: "Low stock products",
                    value: summary.lowCount,
                    hint: `${summary.lowUnits} units`,
                    colorClass: BAR_COLORS.low,
                  },
                ]}
              />
              <BarList
                data={[
                  {
                    label: "Out of stock products",
                    value: summary.outCount,
                    hint: "0 units",
                    colorClass: BAR_COLORS.out,
                  },
                ]}
              />
            </div>

            <div className="mt-5">
              <div
                className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface"
                role="img"
                aria-label={`${summary.inCount} products in stock, ${summary.lowCount} low stock, ${summary.outCount} out of stock`}
              >
                {summary.totalRecords > 0 && (
                  <>
                    <div
                      className="h-full bg-emerald-500"
                      style={{
                        width: `${(summary.inCount / summary.totalRecords) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-amber-400"
                      style={{
                        width: `${(summary.lowCount / summary.totalRecords) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-rose-500"
                      style={{
                        width: `${(summary.outCount / summary.totalRecords) * 100}%`,
                      }}
                    />
                  </>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-semibold text-ink-500">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                  In stock ({summary.inCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full bg-amber-400"
                    aria-hidden="true"
                  />
                  Low stock ({summary.lowCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full bg-rose-500"
                    aria-hidden="true"
                  />
                  Out of stock ({summary.outCount})
                </span>
              </div>
            </div>
          </>
        ) : null}
      </section>

      {/* Toolbar */}
      <section className={`${CARD} mb-4 mt-5 p-4`} aria-label="Inventory filters">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <AdminSearchInput
            id="inventory-search"
            value={filters.query}
            onChange={(value) => updateFilter("query", value)}
            placeholder="Search product, SKU or brand…"
            ariaLabel="Search inventory"
            className="w-full lg:max-w-xs"
          />
          <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3">
            <AdminSelect
              ariaLabel="Filter by stock level"
              value={filters.stock}
              onChange={(value) => updateFilter("stock", value)}
              options={STOCK_FILTERS}
            />
            <AdminSelect
              ariaLabel="Filter by category"
              value={filters.category}
              onChange={(value) => updateFilter("category", value)}
              options={[
                { value: "all", label: "All categories" },
                ...categories.map((category) => ({
                  value: category.slug,
                  label: category.name,
                })),
              ]}
            />
            <AdminSelect
              ariaLabel="Sort inventory"
              value={filters.sort}
              onChange={(value) => updateFilter("sort", value)}
              options={SORT_OPTIONS}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-[11.5px] font-medium text-ink-500" role="status">
            {listLoading ? (
              "Loading inventory…"
            ) : (
              <>
                Showing{" "}
                <span className="font-extrabold text-ink">
                  {total === 0 ? 0 : startIndex + 1}–
                  {Math.min(startIndex + INVENTORY_PER_PAGE, total)}
                </span>{" "}
                of <span className="font-extrabold text-ink">{total}</span>{" "}
                inventory record{total === 1 ? "" : "s"}
                {hasFilters && " matching your filters"}
              </>
            )}
          </p>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-ink-600 transition-colors hover:border-brand/30 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              Reset filters ({activeFilterCount})
            </button>
          )}
        </div>
      </section>

      {listLoading ? (
        <AdminLoadingBlock label="Loading inventory" rows={5} />
      ) : listError ? (
        <AdminErrorPanel
          title="Couldn't load inventory"
          message={listError.message}
          isServerUnavailable={Boolean(listError.isServerUnavailable)}
          onRetry={() => setListTick((value) => value + 1)}
        />
      ) : items.length === 0 ? (
        <div className={CARD}>
          <EmptyState
            icon={PackageCheck}
            title={
              hasFilters
                ? "No inventory items match your filters"
                : "No inventory yet"
            }
            description={
              hasFilters
                ? "Try another search term or reset the filters to view all stock."
                : "Create a product with opening stock to start tracking inventory levels."
            }
            headingLevel="h2"
            headingClassName="text-[15px]"
            action={
              hasFilters ? (
                <Button
                  variant="outline"
                  shape="rounded"
                  size="sm"
                  onClick={resetFilters}
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Clear all filters
                </Button>
              ) : (
                <Button
                  to="/admin/products/add"
                  variant="blue"
                  shape="rounded"
                  size="sm"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Add Product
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
          <TableWrap minWidthClass="min-w-[860px]">
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>Available Qty</Th>
                <Th>Stock Status</Th>
                <Th>Stock Value (Retail)</Th>
                <Th className="text-right">Action</Th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child_td]:border-b-0">
              {items.map((item) => {
                const level = item.stockLevel;
                return (
                  <tr
                    key={item.productId || item.id}
                    className="transition-colors hover:bg-surface/60"
                  >
                    <Td>
                      <div className="flex items-center gap-3">
                        <img
                          src={item.product.image || "/images/hero-laptop.jpg"}
                          onError={handleImageError()}
                          alt=""
                          loading="lazy"
                          className="size-11 shrink-0 rounded-[10px] border border-line bg-surface object-cover"
                        />
                        <div className="min-w-0 max-w-[260px]">
                          <Link
                            to={`/admin/products/edit/${item.productId}`}
                            className="block truncate text-[12.5px] font-bold text-ink transition-colors hover:text-brand"
                          >
                            {item.product.name || "Untitled product"}
                          </Link>
                          <p className="mt-0.5 truncate font-mono text-[10.5px] text-ink-400">
                            {item.product.sku}
                            {item.product.brand
                              ? ` · ${item.product.brand}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <div className="flex flex-col">
                        <span
                          className={`text-[15px] font-extrabold ${
                            level === "out"
                              ? "text-rose-600"
                              : level === "low"
                                ? "text-amber-600"
                                : "text-ink"
                          }`}
                        >
                          {item.quantity}
                          <span className="ml-1 text-[11px] font-medium text-ink-400">
                            unit{item.quantity === 1 ? "" : "s"}
                          </span>
                        </span>
                        <span className="mt-0.5 text-[10.5px] text-ink-400">
                          Low-stock threshold: {item.lowStockThreshold}
                        </span>
                      </div>
                    </Td>
                    <Td>
                      <StatusBadge kind="stock" value={level} />
                    </Td>
                    <Td className="whitespace-nowrap font-semibold text-ink-700">
                      {formatPKR(item.stockValue)}
                    </Td>
                    <Td>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setAdjusting(item)}
                          aria-label={`Adjust stock for ${item.product.name} — ${STOCK_LEVEL_LABEL[level]}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[11.5px] font-bold text-ink-700 transition-colors hover:border-brand/35 hover:bg-brand-light hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                        >
                          <PencilLine className="size-3.5" aria-hidden="true" />
                          Adjust stock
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

      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        className="mt-6"
      />

      {adjusting && (
        <StockAdjustModal
          key={`${adjusting.productId}-${adjusting.quantity}`}
          item={adjusting}
          onClose={() => setAdjusting(null)}
          onSubmit={handleSaveStock}
        />
      )}
    </>
  );
}
