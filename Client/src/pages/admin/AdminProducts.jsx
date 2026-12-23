import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Loader2,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import AdminSearchInput from "../../components/admin/AdminSearchInput";
import AdminSelect from "../../components/admin/AdminSelect";
import StatusBadge from "../../components/admin/StatusBadge";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import Notice from "../../components/admin/Notice";
import { TableWrap, Th, Td } from "../../components/admin/AdminTable";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import ConditionBadge from "../../components/common/ConditionBadge";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";
import { fetchAdminCategories } from "../../services/categoryService";
import { fetchAllInventory } from "../../services/inventoryService";
import {
  deleteProduct,
  fetchAdminProducts,
  fetchAllAdminProducts,
  updateProduct,
} from "../../services/productService";
import { handleImageError } from "../../utils/admin";
import { notifyAdminDataChanged } from "../../utils/adminEvents";
import {
  PRODUCTS_PER_PAGE,
  PRODUCT_STATUS_OPTIONS,
  PRODUCT_TYPE_OPTIONS,
  CONDITION_OPTIONS_ADMIN,
} from "../../utils/adminConfig";
import { formatPKR } from "../../utils/format";

// Only sort keys supported by the admin products API.
const SORT_SELECT = [
  { value: "newest", label: "Newest first" },
  { value: "featured", label: "Featured first" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "price-desc", label: "Price: High → Low" },
  { value: "price-asc", label: "Price: Low → High" },
];

const FEATURED_FILTERS = [
  { value: "all", label: "All products" },
  { value: "featured", label: "Featured only" },
  { value: "not-featured", label: "Not featured" },
];

const STOCK_FILTERS = [
  { value: "all", label: "All stock" },
  { value: "in", label: "In stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];

const INITIAL_FILTERS = {
  query: "",
  category: "all",
  type: "all",
  condition: "all",
  status: "all",
  stock: "all",
  featured: "all",
  sort: "newest",
};

const CARD =
  "rounded-2xl border border-line bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)]";

/**
 * Product management: server-side search, filters, sorting and pagination.
 * Stock quantities come from the live inventory endpoint, and deletes are
 * confirmed by the backend before the list refreshes.
 */
export default function AdminProducts() {
  usePageTitle("Admin · Products");
  const location = useLocation();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState(() => {
    const text = location.state?.notice;
    return text ? { tone: "success", message: text } : null;
  });

  // Supporting data: category options and inventory levels keyed by product id.
  const [categories, setCategories] = useState([]);
  const [inventory, setInventory] = useState(() => new Map());
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState(null);
  const [metaTick, setMetaTick] = useState(0);

  // Product list state.
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [listTick, setListTick] = useState(0);
  const requestRef = useRef(0);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [featuredSavingId, setFeaturedSavingId] = useState("");

  // Debounce the search box so typing doesn't fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(filters.query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.query]);

  // Categories + complete inventory map (used for stock columns and low filter).
  useEffect(() => {
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setMetaLoading(true);
        setMetaError(null);
        return Promise.all([fetchAdminCategories(), fetchAllInventory()]);
      })
      .then((result) => {
        if (!result || !active) return;
        const [categoryList, inventoryResult] = result;
        setCategories(categoryList);
        setInventory(
          new Map(
            inventoryResult.items.map((item) => [item.productId, item]),
          ),
        );
      })
      .catch((error) => {
        if (active) setMetaError(error);
      })
      .finally(() => {
        if (active) setMetaLoading(false);
      });

    return () => {
      active = false;
    };
  }, [metaTick]);

  // Fetch the product page whenever filters, sort, debounced search or page change.
  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    const baseParams = {
      search: debouncedQuery || undefined,
      category: filters.category !== "all" ? filters.category : undefined,
      type: filters.type !== "all" ? filters.type : undefined,
      condition: filters.condition !== "all" ? filters.condition : undefined,
      status: filters.status !== "all" ? filters.status : undefined,
      featured:
        filters.featured === "featured"
          ? true
          : filters.featured === "not-featured"
            ? false
            : undefined,
      sort: filters.sort,
    };

    async function load() {
      setListLoading(true);
      setListError(null);
      try {
        // The products API can only filter by in-stock/out-of-stock. For the
        // "low stock" filter we combine all matching products with the live
        // low-stock inventory set, then paginate the result client-side.
        if (filters.stock === "low") {
          const [productsResult, inventoryResult] = await Promise.all([
            fetchAllAdminProducts(baseParams),
            fetchAllInventory(),
          ]);
          if (!active || requestId !== requestRef.current) return;

          const inventoryMap = new Map(
            inventoryResult.items.map((item) => [item.productId, item]),
          );
          const lowIds = new Set(
            inventoryResult.items
              .filter((item) => item.stockLevel === "low")
              .map((item) => item.productId),
          );
          const matching = productsResult.items.filter((product) =>
            lowIds.has(product.id),
          );
          const pages = Math.ceil(matching.length / PRODUCTS_PER_PAGE);

          if (pages > 0 && page > pages) {
            setPage(pages);
            return;
          }

          const start = (page - 1) * PRODUCTS_PER_PAGE;
          setInventory(inventoryMap);
          setItems(matching.slice(start, start + PRODUCTS_PER_PAGE));
          setTotal(matching.length);
          setTotalPages(pages);
          return;
        }

        const params = {
          ...baseParams,
          page,
          limit: PRODUCTS_PER_PAGE,
        };
        if (filters.stock === "in") params.inStock = true;
        if (filters.stock === "out") params.inStock = false;

        const result = await fetchAdminProducts(params);
        if (!active || requestId !== requestRef.current) return;

        if (
          result.pagination.totalPages > 0 &&
          page > result.pagination.totalPages
        ) {
          setPage(result.pagination.totalPages);
          return;
        }

        setItems(result.items);
        setTotal(result.pagination.total);
        setTotalPages(result.pagination.totalPages);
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
    filters.condition,
    filters.featured,
    filters.sort,
    filters.status,
    filters.stock,
    filters.type,
    page,
    listTick,
  ]);

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  const clearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setDebouncedQuery("");
    setPage(1);
  }, []);

  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== "sort" && value !== INITIAL_FILTERS[key],
  ).length;

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteProduct(pendingDelete.id);
      setNotice({
        tone: "success",
        message: `"${pendingDelete.name}" was deleted from the catalogue.`,
      });
      setPendingDelete(null);
      notifyAdminDataChanged();
      setListTick((tick) => tick + 1);
      setMetaTick((tick) => tick + 1);
    } catch (error) {
      setPendingDelete(null);
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The product could not be deleted. Please refresh and try again.",
      });
    } finally {
      setDeleting(false);
    }
  }

  async function toggleFeatured(product) {
    if (!product || featuredSavingId) return;
    const nextFeatured = !product.featured;
    setFeaturedSavingId(product.id);
    setNotice(null);
    try {
      const updated = await updateProduct(product.id, {
        featured: nextFeatured,
      });
      setItems((current) =>
        current.map((item) => (item.id === product.id ? updated : item)),
      );
      setNotice({
        tone: "success",
        message: nextFeatured
          ? `"${product.name}" is now featured. Only active featured products appear on the public homepage.`
          : `"${product.name}" was removed from featured products.`,
      });
      notifyAdminDataChanged();
    } catch (error) {
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The featured status could not be updated. Please try again.",
      });
    } finally {
      setFeaturedSavingId("");
    }
  }

  const startIndex = (page - 1) * PRODUCTS_PER_PAGE;
  const categoryName = (slug) =>
    categories.find((category) => category.slug === slug)?.name || "Uncategorised";

  return (
    <>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Search, filter and manage every laptop and accessory in your store. Prices here include private wholesale values that never appear on the public website."
        actions={
          <Button to="/admin/products/add" variant="blue" shape="rounded" size="md">
            <Plus className="size-4" aria-hidden="true" />
            Add Product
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

      {metaError && (
        <Notice tone="error" className="mb-4">
          Category and stock details could not be loaded:{" "}
          {metaError.message || "Please try again."}{" "}
          <button
            type="button"
            onClick={() => setMetaTick((tick) => tick + 1)}
            className="font-extrabold underline underline-offset-2"
          >
            Retry
          </button>
        </Notice>
      )}

      {/* Toolbar */}
      <section className={`${CARD} mb-4 p-4`} aria-label="Product filters">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <AdminSearchInput
            id="product-search"
            value={filters.query}
            onChange={(value) => updateFilter("query", value)}
            placeholder="Search name, SKU, brand…"
            ariaLabel="Search products"
            className="w-full lg:max-w-xs"
          />
          <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3">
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
              ariaLabel="Filter by product type"
              value={filters.type}
              onChange={(value) => updateFilter("type", value)}
              options={[{ value: "all", label: "All types" }, ...PRODUCT_TYPE_OPTIONS]}
            />
            <AdminSelect
              ariaLabel="Filter by condition"
              value={filters.condition}
              onChange={(value) => updateFilter("condition", value)}
              options={[
                { value: "all", label: "All conditions" },
                ...CONDITION_OPTIONS_ADMIN,
              ]}
            />
            <AdminSelect
              ariaLabel="Filter by status"
              value={filters.status}
              onChange={(value) => updateFilter("status", value)}
              options={[
                { value: "all", label: "All statuses" },
                ...PRODUCT_STATUS_OPTIONS,
              ]}
            />
            <AdminSelect
              ariaLabel="Filter by stock level"
              value={filters.stock}
              onChange={(value) => updateFilter("stock", value)}
              options={STOCK_FILTERS}
            />
            <AdminSelect
              ariaLabel="Filter by featured status"
              value={filters.featured}
              onChange={(value) => updateFilter("featured", value)}
              options={FEATURED_FILTERS}
            />
            <AdminSelect
              ariaLabel="Sort products"
              value={filters.sort}
              onChange={(value) => updateFilter("sort", value)}
              options={SORT_SELECT}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-[11.5px] font-medium text-ink-500" role="status">
            {listLoading ? (
              "Loading products…"
            ) : (
              <>
                Showing{" "}
                <span className="font-extrabold text-ink">
                  {total === 0 ? 0 : startIndex + 1}–
                  {Math.min(startIndex + PRODUCTS_PER_PAGE, total)}
                </span>{" "}
                of <span className="font-extrabold text-ink">{total}</span> product
                {total === 1 ? "" : "s"}
                {debouncedQuery && (
                  <>
                    {" "}for{" "}
                    <span className="font-bold text-ink">“{debouncedQuery}”</span>
                  </>
                )}
              </>
            )}
          </p>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-ink-600 transition-colors hover:border-brand/30 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              Reset filters ({activeFilterCount})
            </button>
          )}
        </div>
      </section>

      {/* Table / states */}
      {listLoading ? (
        <AdminLoadingBlock label="Loading products" rows={5} />
      ) : listError ? (
        <AdminErrorPanel
          title="Couldn't load products"
          message={listError.message}
          isServerUnavailable={Boolean(listError.isServerUnavailable)}
          onRetry={() => setListTick((tick) => tick + 1)}
        />
      ) : items.length === 0 ? (
        <div className={CARD}>
          <EmptyState
            icon={Package}
            title={
              activeFilterCount === 0
                ? "No products yet"
                : "No products match your filters"
            }
            description={
              activeFilterCount === 0
                ? "Add your first product and it will show up here."
                : "Try a different search term or reset the filters to see all products."
            }
            headingLevel="h2"
            headingClassName="text-[15px]"
            action={
              activeFilterCount === 0 ? (
                <Button to="/admin/products/add" variant="blue" shape="rounded" size="sm">
                  <Plus className="size-4" aria-hidden="true" />
                  Add Product
                </Button>
              ) : (
                <Button variant="outline" shape="rounded" size="sm" onClick={clearFilters}>
                  <RotateCcw className="size-3.5" aria-hidden="true" />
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
          <TableWrap minWidthClass="min-w-[980px]">
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>SKU</Th>
                <Th>Category</Th>
                <Th>Brand</Th>
                <Th>Condition</Th>
                <Th>Stock</Th>
                <Th>Retail Price</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child_td]:border-b-0">
              {items.map((product) => {
                const stockItem = inventory.get(product.id);
                const level = stockItem?.stockLevel || null;
                return (
                  <tr key={product.id} className="transition-colors hover:bg-surface/60">
                    <Td>
                      <div className="flex items-center gap-3">
                        <img
                          src={product.images[0] || "/images/hero-laptop.jpg"}
                          onError={handleImageError()}
                          alt=""
                          loading="lazy"
                          className="size-12 shrink-0 rounded-[10px] border border-line bg-surface object-cover"
                        />
                        <div className="min-w-0 max-w-[210px]">
                          <Link
                            to={`/admin/products/edit/${product.id}`}
                            className="block truncate text-[12.5px] font-bold text-ink transition-colors hover:text-brand"
                          >
                            {product.name}
                          </Link>
                          <p className="mt-0.5 truncate text-[11px] text-ink-400">
                            {product.shortSpecs || "—"}
                          </p>
                          {(product.featured || product.badgeLabels.length > 0) && (
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {product.featured && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-amber-700 ring-1 ring-amber-600/20">
                                  <Star
                                    className="size-2.5 fill-current"
                                    aria-hidden="true"
                                  />
                                  Featured
                                  {product.featuredOrder > 0
                                    ? ` #${product.featuredOrder}`
                                    : ""}
                                </span>
                              )}
                              {product.badgeLabels.slice(0, 2).map((label) => (
                                <span
                                  key={label}
                                  className="rounded-full bg-brand-light px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-brand"
                                >
                                  {label}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span className="font-mono text-[11.5px] font-semibold text-ink-600">
                        {product.sku}
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {product.categoryName || categoryName(product.categorySlug)}
                    </Td>
                    <Td className="whitespace-nowrap">{product.brand}</Td>
                    <Td>
                      <ConditionBadge condition={product.condition} />
                    </Td>
                    <Td>
                      {metaLoading && !stockItem ? (
                        <span className="text-ink-400">…</span>
                      ) : stockItem ? (
                        <div className="flex flex-col gap-1">
                          <span className="text-[12.5px] font-extrabold text-ink">
                            {stockItem.quantity} unit
                            {stockItem.quantity === 1 ? "" : "s"}
                          </span>
                          {level && level !== "in" && (
                            <StatusBadge kind="stock" value={level} className="self-start" />
                          )}
                        </div>
                      ) : (
                        <span className="text-[11.5px] text-ink-400">
                          No inventory record
                        </span>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span className="block font-extrabold text-ink">
                        {formatPKR(
                          product.saleActive
                            ? product.salePrice
                            : product.retailPrice,
                        )}
                      </span>
                      {product.saleActive ? (
                        <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px]">
                          <span className="text-ink-400 line-through">
                            {formatPKR(product.retailPrice)}
                          </span>
                          <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-extrabold text-emerald-700">
                            -{product.discountPercent}%
                          </span>
                        </span>
                      ) : product.salePriceRaw ? (
                        <span className="mt-0.5 block text-[10.5px] text-amber-700">
                          Sale {formatPKR(product.salePriceRaw)} (inactive)
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      <StatusBadge kind="product" value={product.status} />
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleFeatured(product)}
                          disabled={featuredSavingId === product.id}
                          aria-label={
                            product.featured
                              ? `Remove ${product.name} from featured`
                              : `Feature ${product.name}`
                          }
                          aria-pressed={product.featured}
                          title={
                            product.featured
                              ? "Remove from featured"
                              : "Mark as featured"
                          }
                          className={`grid size-8 place-items-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-50 ${
                            product.featured
                              ? "border-amber-300 bg-amber-50 text-amber-600 hover:bg-amber-100"
                              : "border-line bg-white text-ink-500 hover:border-amber-300 hover:text-amber-600"
                          }`}
                        >
                          {featuredSavingId === product.id ? (
                            <Loader2
                              className="size-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Star
                              className={`size-3.5 ${
                                product.featured ? "fill-current" : ""
                              }`}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                        <Link
                          to={`/admin/products/edit/${product.id}`}
                          aria-label={`Edit ${product.name}`}
                          title="Edit product"
                          className="grid size-8 place-items-center rounded-lg border border-line bg-white text-ink-600 transition-colors hover:border-brand/35 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(product)}
                          aria-label={`Delete ${product.name}`}
                          title="Delete product"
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

      {!listLoading && !listError && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          className="mt-6"
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete this product?"
        description={
          pendingDelete
            ? `"${pendingDelete.name}" (${pendingDelete.sku}) will be permanently deleted along with its inventory record. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete product"
      />
    </>
  );
}
