import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, FolderOpen, RefreshCw } from "lucide-react";
import SectionHeading from "../common/SectionHeading";
import { fetchPublicCategories } from "../../services/categoryService";

const FALLBACK_IMAGE = "/images/categories/business.jpg";

/**
 * "Shop by Category" — live laptop categories from the public API in one row
 * on desktop, matching the reference grid.
 */
export default function CategoryGrid() {
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [error, setError] = useState("");
  const requestRef = useRef(0);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    const requestId = ++requestRef.current;

    fetchPublicCategories({ type: "laptop" })
      .then((data) => {
        if (!active || requestId !== requestRef.current) return;
        setCategories(data);
        setStatus("success");
      })
      .catch((err) => {
        if (!active || requestId !== requestRef.current) return;
        setError(err?.message || "Unable to load categories right now.");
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

  const visible = categories.slice(0, 6);

  return (
    <section className="container-x py-10 sm:py-12">
      <SectionHeading
        eyebrow="Shop by Category"
        title="Find the Perfect Laptop"
        action={{ label: "View All Categories", to: "/laptops" }}
      />

      {status === "loading" && (
        <div
          aria-busy="true"
          aria-label="Loading categories"
          className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse overflow-hidden rounded-2xl border border-line bg-white"
            >
              <div className="aspect-[16/10] bg-surface" />
              <div className="space-y-2 px-3.5 pb-4 pt-3">
                <div className="h-3 w-2/3 rounded-full bg-surface" />
                <div className="h-2.5 w-1/2 rounded-full bg-surface" />
              </div>
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-line bg-surface/60 px-5 py-8 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-sm font-bold text-ink">
              Categories could not be loaded
            </p>
            <p className="mt-1 text-[12.5px] text-ink-500">
              {error ||
                "Please check your connection and try again, or browse all products."}
            </p>
          </div>
          <button
            type="button"
            onClick={retry}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 text-xs font-bold text-ink transition-colors hover:border-brand/30 hover:text-brand"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {status === "success" && visible.length === 0 && (
        <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-white text-ink-400 shadow-soft">
            <FolderOpen className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-bold text-ink">
            No categories are listed yet
          </p>
          <p className="mt-1 max-w-sm text-[12.5px] text-ink-500">
            New laptop collections are added regularly. Browse all products or
            message us on WhatsApp for help choosing.
          </p>
        </div>
      )}

      {status === "success" && visible.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
          {visible.map((category) => {
            const subtitle = category.description
              ? category.description
              : `${category.productCount} ${
                  category.productCount === 1 ? "product" : "products"
                }`;
            return (
              <Link
                key={category.id || category.slug}
                to={`/products?category=${encodeURIComponent(category.slug)}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand/25 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-surface">
                  <img
                    src={category.imageUrl || FALLBACK_IMAGE}
                    alt={category.imageAlt || category.name}
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      if (!event.currentTarget.dataset.fallback) {
                        event.currentTarget.dataset.fallback = "true";
                        event.currentTarget.src = FALLBACK_IMAGE;
                      }
                    }}
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-linear-to-t from-ink/25 via-transparent to-transparent opacity-70"
                    aria-hidden="true"
                  />
                </div>

                <div className="flex flex-1 items-center justify-between gap-2 px-3 pb-3.5 pt-3 sm:px-3.5 sm:pb-4">
                  <div className="min-w-0">
                    <h3 className="text-[12.5px] font-extrabold leading-tight tracking-[-0.015em] text-ink transition-colors group-hover:text-brand sm:text-[13px]">
                      {category.name}
                    </h3>
                    <p className="mt-1 line-clamp-1 text-[10.5px] leading-snug text-ink-500">
                      {subtitle}
                    </p>
                  </div>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-ink/10 text-ink transition-all duration-200 group-hover:border-brand group-hover:bg-brand group-hover:text-white">
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
