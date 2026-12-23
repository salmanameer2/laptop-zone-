import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  MessageSquareText,
  Package,
  PackageCheck,
  PackageX,
  Plus,
  Star,
} from "lucide-react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import StatCard from "../../components/admin/StatCard";
import StatusBadge from "../../components/admin/StatusBadge";
import BarList from "../../components/admin/BarList";
import DonutChart from "../../components/admin/DonutChart";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import EmptyState from "../../components/common/EmptyState";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";
import { fetchAdminCategories } from "../../services/categoryService";
import { fetchAllInventory } from "../../services/inventoryService";
import {
  fetchAdminInquiries,
} from "../../services/inquiryService";
import { fetchAdminProducts } from "../../services/productService";
import { formatDateTime, handleImageError } from "../../utils/admin";
import { CHART_COLORS, formatPKRShort } from "../../utils/adminConfig";
import { formatPKR } from "../../utils/format";

const CARD =
  "rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]";

const INQUIRY_TYPE_COLORS = {
  product: CHART_COLORS.brand,
  wholesale: CHART_COLORS.violet,
  general: CHART_COLORS.slate,
};

async function loadDashboard() {
  const [
    productsTotal,
    activeProductsTotal,
    featuredProductsTotal,
    inventoryAll,
    categories,
    inquiriesTotal,
    newInquiriesTotal,
    unreadInquiriesTotal,
    productTypeTotal,
    wholesaleTypeTotal,
    generalTypeTotal,
    recentInquiriesResult,
    recentProductsResult,
  ] = await Promise.all([
    fetchAdminProducts({ page: 1, limit: 1 }),
    fetchAdminProducts({ status: "active", page: 1, limit: 1 }),
    fetchAdminProducts({ status: "active", featured: true, page: 1, limit: 1 }),
    fetchAllInventory(),
    fetchAdminCategories(),
    fetchAdminInquiries({ page: 1, limit: 1 }),
    fetchAdminInquiries({ status: "new", page: 1, limit: 1 }),
    fetchAdminInquiries({ read: "unread", page: 1, limit: 1 }),
    fetchAdminInquiries({ type: "product", page: 1, limit: 1 }),
    fetchAdminInquiries({ type: "wholesale", page: 1, limit: 1 }),
    fetchAdminInquiries({ type: "general", page: 1, limit: 1 }),
    fetchAdminInquiries({ sort: "newest", page: 1, limit: 5 }),
    fetchAdminProducts({ sort: "newest", page: 1, limit: 5 }),
  ]);

  const inventory = inventoryAll.items;

  return {
    totalProducts: productsTotal.pagination.total,
    activeProducts: activeProductsTotal.pagination.total,
    featuredProducts: featuredProductsTotal.pagination.total,
    categories,
    inventory,
    totalInquiries: inquiriesTotal.pagination.total,
    newInquiries: newInquiriesTotal.pagination.total,
    unreadInquiries: unreadInquiriesTotal.pagination.total,
    inquiryTypeCounts: {
      product: productTypeTotal.pagination.total,
      wholesale: wholesaleTypeTotal.pagination.total,
      general: generalTypeTotal.pagination.total,
    },
    recentInquiries: recentInquiriesResult.items,
    recentProducts: recentProductsResult.items,
  };
}

/** Admin overview: key numbers aggregated from the live admin APIs. */
export default function AdminDashboard() {
  usePageTitle("Admin Dashboard");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [tick, setTick] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    loadDashboard()
      .then((result) => {
        if (!active || requestId !== requestRef.current) return;
        setData(result);
      })
      .catch((error) => {
        if (!active || requestId !== requestRef.current) return;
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

  const retry = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setTick((value) => value + 1);
  }, []);

  if (loading) {
    return (
      <>
        <AdminPageHeader
          eyebrow="Overview"
          title="Dashboard"
          description="A quick look at your catalogue, stock health and customer inquiries."
          actions={
            <Button
              to="/admin/products/add"
              variant="blue"
              shape="rounded"
              size="md"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add Product
            </Button>
          }
        />
        <AdminLoadingBlock label="Loading dashboard" rows={8} />
      </>
    );
  }

  if (loadError || !data) {
    return (
      <>
        <AdminPageHeader
          eyebrow="Overview"
          title="Dashboard"
          description="A quick look at your catalogue, stock health and customer inquiries."
        />
        <AdminErrorPanel
          title="Couldn't load the dashboard"
          message={loadError?.message}
          isServerUnavailable={Boolean(loadError?.isServerUnavailable)}
          onRetry={retry}
        />
      </>
    );
  }

  const {
    totalProducts,
    activeProducts,
    featuredProducts,
    categories,
    inventory,
    totalInquiries,
    newInquiries,
    unreadInquiries,
    inquiryTypeCounts,
    recentInquiries,
    recentProducts,
  } = data;

  const lowStock = inventory.filter((item) => item.stockLevel === "low");
  const outOfStock = inventory.filter((item) => item.stockLevel === "out");
  const inStockCount = inventory.filter((item) => item.stockLevel === "in").length;
  const lowStockUnits = lowStock.reduce((sum, item) => sum + item.quantity, 0);

  const stockUnits = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const retailValue = inventory.reduce((sum, item) => sum + item.stockValue, 0);

  const attentionProducts = [...lowStock, ...outOfStock]
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 5);

  const inquiryTypeData = [
    { key: "product", label: "Product" },
    { key: "wholesale", label: "Wholesale" },
    { key: "general", label: "General" },
  ].map((item) => ({
    label: item.label,
    value: inquiryTypeCounts[item.key],
    color: INQUIRY_TYPE_COLORS[item.key],
  }));

  const topCategories = [...categories]
    .map((category) => ({
      label: category.name,
      value: category.productCount || 0,
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const inactiveProducts = Math.max(totalProducts - activeProducts, 0);

  return (
    <>
      <AdminPageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="A quick look at your catalogue, stock health and customer inquiries. All numbers are loaded live from the Laptop Zone database."
        actions={
          <Button
            to="/admin/products/add"
            variant="blue"
            shape="rounded"
            size="md"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add Product
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Products"
          value={totalProducts}
          hint={`${activeProducts} active · ${inactiveProducts} draft or archived`}
          icon={Package}
          tone="blue"
          to="/admin/products"
        />
        <StatCard
          label="Active Products"
          value={activeProducts}
          hint="Visible on the public website"
          icon={PackageCheck}
          tone="emerald"
          to="/admin/products"
        />
        <StatCard
          label="Featured Products"
          value={featuredProducts}
          hint="Active products shown in the homepage Featured section"
          icon={Star}
          tone="amber"
          to="/admin/products"
        />
        <StatCard
          label="Low Stock"
          value={lowStock.length}
          hint={
            lowStock.length > 0
              ? "At or below each product's low-stock threshold"
              : "No products are running low"
          }
          icon={AlertTriangle}
          tone="amber"
          to="/admin/inventory"
        />
        <StatCard
          label="Out of Stock"
          value={outOfStock.length}
          hint="Zero units available right now"
          icon={PackageX}
          tone="rose"
          to="/admin/inventory"
        />
        <StatCard
          label="Total Inquiries"
          value={totalInquiries}
          hint={`${unreadInquiries} unread across all statuses`}
          icon={MessageSquareText}
          tone="violet"
          to="/admin/inquiries"
        />
        <StatCard
          label="New Inquiries"
          value={newInquiries}
          hint="Waiting for a first response"
          icon={MessageSquareText}
          tone="amber"
          to="/admin/inquiries"
        />
      </div>

      {/* Charts */}
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className={CARD} aria-labelledby="dash-inquiry-mix">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2
                id="dash-inquiry-mix"
                className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
              >
                Inquiries by Type
              </h2>
              <p className="mt-0.5 text-[11.5px] text-ink-500">
                Product, wholesale and general questions
              </p>
            </div>
            <span className="grid size-9 place-items-center rounded-xl bg-violet/10 text-violet-dark">
              <MessageSquareText className="size-4" aria-hidden="true" />
            </span>
          </div>
          <DonutChart data={inquiryTypeData} centerLabel="Inquiries" />
        </section>

        <section className={CARD} aria-labelledby="dash-category-mix">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2
                id="dash-category-mix"
                className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
              >
                Products by Category
              </h2>
              <p className="mt-0.5 text-[11.5px] text-ink-500">
                Top categories by number of products
              </p>
            </div>
            <span className="grid size-9 place-items-center rounded-xl bg-brand-light text-brand">
              <Boxes className="size-4" aria-hidden="true" />
            </span>
          </div>
          {topCategories.length > 0 ? (
            <BarList data={topCategories} valueFormatter={(v) => `${v} pcs`} />
          ) : (
            <p className="text-[12px] text-ink-500">
              No products are assigned to categories yet.
            </p>
          )}
        </section>

        <section className={CARD} aria-labelledby="dash-inventory-health">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2
                id="dash-inventory-health"
                className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
              >
                Inventory Overview
              </h2>
              <p className="mt-0.5 text-[11.5px] text-ink-500">
                {stockUnits} unit{stockUnits === 1 ? "" : "s"} on hand ·{" "}
                {formatPKRShort(retailValue)} retail value
              </p>
            </div>
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <CircleDollarSign className="size-4" aria-hidden="true" />
            </span>
          </div>

          <BarList
            data={[
              {
                label: "In stock",
                value: inStockCount,
                hint: "above low-stock threshold",
                colorClass: "bg-emerald-500",
              },
              {
                label: "Low stock",
                value: lowStock.length,
                hint: `${lowStockUnits} unit${lowStockUnits === 1 ? "" : "s"}`,
                colorClass: "bg-amber-400",
              },
              {
                label: "Out of stock",
                value: outOfStock.length,
                hint: "0 units",
                colorClass: "bg-rose-500",
              },
            ]}
          />

          <Link
            to="/admin/inventory"
            className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-bold text-brand transition-colors hover:text-brand-dark"
          >
            Manage inventory
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </section>
      </div>

      {/* Recent activity */}
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* Recent inquiries */}
        <section
          className={`${CARD} xl:col-span-3`}
          aria-labelledby="dash-recent-inquiries"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="dash-recent-inquiries"
                className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
              >
                Recent Inquiries
              </h2>
              <p className="mt-0.5 text-[11.5px] text-ink-500">
                Latest customer questions from the website
              </p>
            </div>
            <Link
              to="/admin/inquiries"
              className="inline-flex items-center gap-1 text-[11.5px] font-bold text-brand transition-colors hover:text-brand-dark"
            >
              View all
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentInquiries.length === 0 ? (
            <EmptyState
              icon={MessageSquareText}
              title="No inquiries yet"
              description="New questions from the website will appear here."
              headingLevel="h3"
            />
          ) : (
            <ul className="divide-y divide-line">
              {recentInquiries.map((inquiry) => (
                <li key={inquiry.id}>
                  <Link
                    to={`/admin/inquiries/${inquiry.id}`}
                    className="group flex flex-col gap-2 rounded-xl px-2 py-3 transition-colors hover:bg-surface sm:flex-row sm:items-center sm:gap-4"
                  >
                    <span className="flex min-w-0 flex-1 items-start gap-3">
                      <span
                        className={`mt-1.5 size-2 shrink-0 rounded-full ${
                          inquiry.read ? "bg-transparent" : "bg-brand"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="truncate text-[12.5px] font-bold text-ink group-hover:text-brand">
                            {inquiry.name}
                          </span>
                          <StatusBadge kind="type" value={inquiry.type} />
                          {!inquiry.read && (
                            <span className="text-[10px] font-extrabold uppercase tracking-wide text-brand">
                              Unread
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-ink-500">
                          {inquiry.subject}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-ink-400">
                          {inquiry.productName || "General inquiry"} ·{" "}
                          {formatDateTime(inquiry.createdAt)}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 pl-5 sm:pl-0">
                      <StatusBadge kind="inquiry" value={inquiry.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent products + attention */}
        <div className="space-y-5 xl:col-span-2">
          <section className={CARD} aria-labelledby="dash-recent-products">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="dash-recent-products"
                  className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                >
                  Recent Products
                </h2>
                <p className="mt-0.5 text-[11.5px] text-ink-500">
                  Newest additions to the catalogue
                </p>
              </div>
              <Link
                to="/admin/products"
                className="inline-flex items-center gap-1 text-[11.5px] font-bold text-brand transition-colors hover:text-brand-dark"
              >
                All products
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentProducts.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No products yet"
                description="Add your first product to get started."
                headingLevel="h3"
              />
            ) : (
              <ul className="space-y-3">
                {recentProducts.map((product) => (
                  <li key={product.id} className="flex items-center gap-3">
                    <img
                      src={product.images[0] || "/images/hero-laptop.jpg"}
                      onError={handleImageError()}
                      alt=""
                      loading="lazy"
                      className="size-11 shrink-0 rounded-[10px] border border-line bg-surface object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/admin/products/edit/${product.id}`}
                        className="block truncate text-[12.5px] font-bold text-ink transition-colors hover:text-brand"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-0.5 truncate text-[11px] text-ink-500">
                        {product.categoryName} · {product.sku}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11.5px] font-extrabold text-ink">
                        {formatPKR(product.price)}
                      </p>
                      <div className="mt-1">
                        <StatusBadge kind="product" value={product.status} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={CARD} aria-labelledby="dash-attention">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="dash-attention"
                  className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                >
                  Needs Attention
                </h2>
                <p className="mt-0.5 text-[11.5px] text-ink-500">
                  Low and out-of-stock products
                </p>
              </div>
              <Link
                to="/admin/inventory"
                className="inline-flex items-center gap-1 text-[11.5px] font-bold text-brand transition-colors hover:text-brand-dark"
              >
                Restock
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {attentionProducts.length === 0 ? (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-3 text-[12px] font-semibold text-emerald-700">
                {inventory.length === 0
                  ? "No inventory records exist yet. Add a product to start tracking stock."
                  : "Every tracked product is comfortably in stock."}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {attentionProducts.map((item) => (
                  <li
                    key={item.productId || item.id}
                    className="flex items-center gap-3 rounded-xl border border-line/80 bg-surface/50 px-3 py-2.5"
                  >
                    <img
                      src={item.product.image || "/images/hero-laptop.jpg"}
                      onError={handleImageError()}
                      alt=""
                      loading="lazy"
                      className="size-9 shrink-0 rounded-lg border border-line bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-bold text-ink">
                        {item.product.name || "Untitled product"}
                      </p>
                      <p className="text-[10.5px] text-ink-500">
                        {item.quantity} unit{item.quantity === 1 ? "" : "s"} ·{" "}
                        {item.product.sku}
                      </p>
                    </div>
                    <StatusBadge kind="stock" value={item.stockLevel} />
                    <Link
                      to="/admin/inventory"
                      aria-label={`Adjust stock for ${item.product.name || "product"}`}
                      className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink-500 transition-colors hover:border-brand/30 hover:text-brand"
                    >
                      <Boxes className="size-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
