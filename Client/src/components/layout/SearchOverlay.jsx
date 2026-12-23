import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, RefreshCw, Search, X } from "lucide-react";
import { fetchPublicProducts } from "../../services/productService";
import { formatPKR } from "../../utils/format";

const QUICK_SEARCHES = [
  { label: "MacBook", to: "/products?q=MacBook" },
  { label: "Gaming laptops", to: "/products?q=gaming" },
  { label: "PKR 50,000 – 150,000", to: "/products?price=50k-150k" },
  { label: "Accessories", to: "/products?type=accessory" },
  { label: "Used laptops", to: "/products?condition=used" },
];

/**
 * Full-screen search overlay opened from the header. Queries the live public
 * product API (debounced) and sends full searches to /products?q=...
 */
export default function SearchOverlay({ open, onClose }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [error, setError] = useState("");
  const [retryTick, setRetryTick] = useState(0);
  const inputRef = useRef(null);
  const requestRef = useRef(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const term = query.trim();
    if (!term) {
      requestRef.current += 1;
      return undefined;
    }

    const requestId = ++requestRef.current;

    const timer = window.setTimeout(() => {
      fetchPublicProducts({ search: term, limit: 5 })
        .then((result) => {
          if (requestId !== requestRef.current) return;
          setResults(result.items);
          setStatus("success");
        })
        .catch((err) => {
          if (requestId !== requestRef.current) return;
          setResults([]);
          setError(err?.message || "Search is unavailable right now.");
          setStatus("error");
        });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [query, open, retryTick]);

  const retry = useCallback(() => {
    setStatus("loading");
    setError("");
    setRetryTick((tick) => tick + 1);
  }, []);

  if (!open) return null;

  const trimmedQuery = query.trim();

  function handleQueryChange(value) {
    setQuery(value);
    if (!value.trim()) {
      requestRef.current += 1;
      setResults([]);
      setStatus("idle");
      setError("");
    } else {
      setStatus("loading");
      setError("");
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const term = query.trim();
    handleClose();
    navigate(term ? `/products?q=${encodeURIComponent(term)}` : "/products");
  }

  function handleClose() {
    setQuery("");
    onClose();
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex justify-center bg-ink/50 px-3 pt-20 backdrop-blur-sm sm:px-6 sm:pt-28"
      role="dialog"
      aria-modal="true"
      aria-label="Search products"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div className="animate-fade-up h-fit w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-white shadow-hero">
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-b border-line px-3 py-2 sm:px-4"
          role="search"
        >
          <Search
            className="size-5 shrink-0 text-ink-400"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Search laptops, accessories, brands..."
            aria-label="Search products"
            maxLength={100}
            className="h-12 min-w-0 flex-1 bg-transparent text-[15px] font-medium text-ink outline-none placeholder:text-ink-400"
          />
          {status === "loading" && trimmedQuery && (
            <Loader2
              className="size-4 shrink-0 animate-spin text-ink-400"
              aria-label="Searching"
            />
          )}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close search"
            className="grid size-9 shrink-0 place-items-center rounded-full text-ink-500 transition-colors hover:bg-surface hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </form>

        <div className="max-h-[65vh] overflow-y-auto p-4 sm:p-5">
          {!trimmedQuery && (
            <>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-ink-400">
                Popular searches
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK_SEARCHES.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={handleClose}
                    className="rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink-700 transition-colors hover:border-brand/30 hover:bg-brand-light hover:text-brand"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
              <p className="mt-5 text-[12px] leading-relaxed text-ink-500">
                Start typing to see matching products, or press Enter to view
                all results.
              </p>
            </>
          )}

          {trimmedQuery && status === "loading" && results.length === 0 && (
            <div
              role="status"
              className="flex items-center justify-center gap-2 py-10 text-[12.5px] font-medium text-ink-500"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Searching products…
            </div>
          )}

          {trimmedQuery && status === "error" && (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm font-bold text-ink">
                Search is temporarily unavailable
              </p>
              <p className="max-w-sm text-[12.5px] leading-relaxed text-ink-500">
                {error}
              </p>
              <button
                type="button"
                onClick={retry}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-xs font-bold text-ink transition-colors hover:border-brand/30 hover:text-brand"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Try again
              </button>
            </div>
          )}

          {trimmedQuery && status === "success" && results.length === 0 && (
            <div className="py-8 text-center">
              <p className="text-sm font-bold text-ink">
                No products found for “{trimmedQuery}”
              </p>
              <p className="mt-1.5 text-[12.5px] text-ink-500">
                Try a brand, model or category like “HP”, “gaming” or “mouse”.
              </p>
              <button
                type="button"
                onClick={handleSubmit}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"
              >
                Browse all products
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {trimmedQuery && results.length > 0 && status !== "error" && (
            <>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-ink-400">
                Products
              </p>
              <ul className="mt-2 divide-y divide-line">
                {results.map((product) => (
                  <li key={product.id}>
                    <Link
                      to={`/products/${product.slug}`}
                      onClick={handleClose}
                      className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface"
                    >
                      <img
                        src={
                          product.images[0] ||
                          "/images/categories/business.jpg"
                        }
                        alt=""
                        className="size-12 shrink-0 rounded-lg border border-line bg-surface object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-ink group-hover:text-brand">
                          {product.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink-500">
                          {[product.brand, product.shortSpecs]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <span className="shrink-0 text-[12px] font-extrabold text-ink">
                        {formatPKR(product.price)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={handleSubmit}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"
              >
                View all results for “{trimmedQuery}”
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
