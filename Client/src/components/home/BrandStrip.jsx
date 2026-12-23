import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Package } from "lucide-react";
import {
  SiAcer,
  SiApple,
  SiAsus,
  SiDell,
  SiHp,
  SiLenovo,
  SiMsi,
  SiSamsung,
} from "react-icons/si";
import { FaMicrosoft } from "react-icons/fa6";
import { fetchPublicProducts } from "../../services/productService";

const KNOWN_BRAND_ICONS = [
  { match: ["apple", "macbook"], icon: SiApple },
  { match: ["asus"], icon: SiAsus },
  { match: ["dell"], icon: SiDell },
  { match: ["hp", "hewlett"], icon: SiHp },
  { match: ["lenovo"], icon: SiLenovo },
  { match: ["acer"], icon: SiAcer },
  { match: ["msi"], icon: SiMsi },
  { match: ["microsoft", "surface"], icon: FaMicrosoft },
  { match: ["samsung"], icon: SiSamsung },
];

function iconForBrand(name) {
  const lower = String(name || "").toLowerCase();
  const found = KNOWN_BRAND_ICONS.find(({ match }) =>
    match.some((token) => lower === token || lower.includes(token)),
  );
  return found ? found.icon : Package;
}

/**
 * Monochrome brand row below the hero. Brands are derived from the live
 * public catalogue so only brands that actually have listings are shown.
 */
export default function BrandStrip() {
  const [brands, setBrands] = useState([]);
  const [status, setStatus] = useState("loading");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchPublicProducts({ limit: 50, sort: "name-asc" })
      .then((result) => {
        if (!mountedRef.current) return;
        const unique = new Map();
        result.items.forEach((product) => {
          const name = String(product.brand || "").trim();
          if (name && !unique.has(name.toLowerCase())) {
            unique.set(name.toLowerCase(), name);
          }
        });
        setBrands([...unique.values()].sort((a, b) => a.localeCompare(b)));
        setStatus("success");
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setStatus("error");
      });
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const visibleBrands = useMemo(() => brands.slice(0, 9), [brands]);

  return (
    <section
      aria-label="Shop by brand"
      className="border-y border-line/80 bg-white"
    >
      <div className="container-x flex flex-col gap-4 py-5 lg:flex-row lg:items-center lg:gap-6">
        {status === "loading" && (
          <div
            aria-busy="true"
            aria-label="Loading brands"
            className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-4"
          >
            {Array.from({ length: 7 }).map((_, index) => (
              <span
                key={index}
                className="h-5 w-20 animate-pulse rounded-full bg-surface"
              />
            ))}
          </div>
        )}

        {status === "error" && (
          <p className="flex-1 text-[12.5px] font-medium text-ink-500">
            Brands could not be loaded right now. Use the search or browse all
            products instead.
          </p>
        )}

        {status === "success" && visibleBrands.length === 0 && (
          <p className="flex-1 text-[12.5px] font-medium text-ink-500">
            No brands are listed yet — new stock is added regularly.
          </p>
        )}

        {status === "success" && visibleBrands.length > 0 && (
          <div className="grid flex-1 grid-cols-3 gap-x-3 gap-y-4 min-[430px]:grid-cols-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-5 lg:flex-nowrap">
            {visibleBrands.map((name) => {
              const Icon = iconForBrand(name);
              return (
                <Link
                  key={name}
                  to={`/products?brand=${encodeURIComponent(name)}`}
                  aria-label={`Browse ${name} products`}
                  title={`${name} products`}
                  className="group inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-1 py-1 text-ink-400 transition-colors hover:text-ink sm:justify-start lg:justify-center"
                >
                  <Icon
                    className="size-[18px] shrink-0 transition-colors group-hover:text-brand sm:size-5"
                    aria-hidden="true"
                  />
                  <span className="truncate text-[12.5px] font-extrabold tracking-[-0.02em] sm:text-[13.5px]">
                    {name}
                  </span>
                </Link>
              );
            })}
          </div>
        )}

        <Link
          to="/products"
          className="group inline-flex shrink-0 items-center gap-1.5 self-end text-[11.5px] font-bold text-ink transition-colors hover:text-brand lg:self-auto"
        >
          View All Brands
          <ArrowRight
            className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}
