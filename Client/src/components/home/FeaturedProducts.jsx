import { useEffect, useMemo, useRef, useState } from "react";
import { PackageSearch, RefreshCw } from "lucide-react";
import SectionHeading from "../common/SectionHeading";
import ProductCard from "../products/ProductCard";
import { fetchFeaturedProducts } from "../../services/productService";

const TABS = [
  { key: "all", label: "All" },
  { key: "laptop", label: "Laptops" },
  { key: "accessory", label: "Accessories" },
];

/**
 * "Top Picks for Every Need" — live featured products from the public API.
 * Tabs switch between all featured picks, laptops and accessories.
 */
export default function FeaturedProducts() {
  const [activeTab, setActiveTab] = useState("all");
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [error, setError] = useState("");
  const requestRef = useRef(0);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    const requestId = ++requestRef.current;

    fetchFeaturedProducts(12)
      .then((data) => {
        if (!active || requestId !== requestRef.current) return;
        setProducts(data);
        setStatus("success");
      })
      .catch((err) => {
        if (!active || requestId !== requestRef.current) return;
        setError(err?.message || "Unable to load featured products right now.");
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [retryTick]);

  function retry() {
    setStatus("loading");
    setError("");
    setRetryTick((tick) => tick + 1);
  }

  const picks = useMemo(() => {
    const filtered =
      activeTab === "all"
        ? products
        : products.filter((product) => product.type === activeTab);
    return filtered.slice(0, 5);
  }, [products, activeTab]);

  return (
    <section className="container-x pb-9 pt-1 sm:pb-11">
      <SectionHeading
        eyebrow="Bestselling Laptops"
        title="Top Picks for Every Need"
        action={{ label: "View All Products", to: "/products" }}
      />

      <div
        role="group"
        aria-label="Filter featured products"
        className="no-scrollbar -mx-4 mt-5 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-pressed={active}
              className={`h-9 shrink-0 rounded-full px-4 text-[11.5px] font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 ${
                active
                  ? "bg-dark text-white shadow-[0_8px_18px_-10px_rgba(13,21,34,0.8)]"
                  : "border border-line bg-white text-ink-600 hover:border-brand/25 hover:bg-brand-light hover:text-brand"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
        <span className="ml-auto hidden shrink-0 text-[11px] font-medium text-ink-400 xl:inline">
          Hand-picked by our Lahore team
        </span>
      </div>

      {status === "loading" && (
        <div
          aria-busy="true"
          aria-label="Loading featured products"
          className="mt-5 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-5"
        >
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse rounded-2xl border border-line bg-white p-3"
            >
              <div className="aspect-[5/4] rounded-xl bg-surface" />
              <div className="mt-3 h-2.5 w-1/3 rounded-full bg-surface" />
              <div className="mt-2 h-3.5 w-4/5 rounded-full bg-surface" />
              <div className="mt-2 h-2.5 w-3/5 rounded-full bg-surface" />
              <div className="mt-4 h-5 w-2/5 rounded-full bg-surface" />
              <div className="mt-3 h-10 w-full rounded-full bg-surface" />
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-line bg-surface/60 px-5 py-8 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-sm font-bold text-ink">
              Featured products could not be loaded
            </p>
            <p className="mt-1 text-[12.5px] text-ink-500">
              {error ||
                "Please check your connection and try again, or browse all products."}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={retry}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-xs font-bold text-ink transition-colors hover:border-brand/30 hover:text-brand"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>
      )}

      {status === "success" && picks.length === 0 && (
        <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-white text-ink-400 shadow-soft">
            <PackageSearch className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-bold text-ink">
            {products.length === 0
              ? "No featured products yet"
              : `No featured ${activeTab === "laptop" ? "laptops" : "accessories"} right now`}
          </p>
          <p className="mt-1 max-w-sm text-[12.5px] text-ink-500">
            Browse the full catalogue to see everything currently listed.
          </p>
        </div>
      )}

      {status === "success" && picks.length > 0 && (
        <div
          key={activeTab}
          className="animate-fade-in mt-5 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-5"
        >
          {picks.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
