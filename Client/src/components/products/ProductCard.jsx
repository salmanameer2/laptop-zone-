import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Badge from "../common/Badge";
import Price from "../common/Price";
import StockBadge from "../common/StockBadge";
import { getStockInfo, productWhatsAppUrl } from "../../utils/format";

/**
 * Product card used in the home page top picks and all listing pages.
 * Price shown is the public retail price only — wholesale pricing is never
 * rendered on the customer website.
 */
export default function ProductCard({ product, className = "" }) {
  const [saved, setSaved] = useState(false);
  const stockInfo = getStockInfo(product.stock);
  const soldOut = stockInfo.key === "out";
  const detailsPath = `/products/${product.slug}`;
  const badges =
    product.badges?.length > 0
      ? product.badges
      : product.badge
        ? [product.badge]
        : [];
  const summaryText =
    product.highlights?.length > 0
      ? product.highlights.join(" · ")
      : product.shortSpecs;

  return (
    <article
      className={`group flex h-full flex-col rounded-2xl border border-line bg-white p-2.5 transition-all duration-300 hover:-translate-y-1 hover:border-brand/25 hover:shadow-card sm:p-3 ${className}`}
    >
      <div className="relative overflow-hidden rounded-xl bg-surface">
        <Link
          to={detailsPath}
          className="block aspect-[5/4] overflow-hidden"
          aria-label={`View details for ${product.name}`}
        >
          <img
            src={product.images[0] || "/images/categories/business.jpg"}
            alt={`${product.name}${product.brand ? ` by ${product.brand}` : ""} — ${product.condition || "new"} ${product.type === "accessory" ? "accessory" : "laptop"}`}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
          />
        </Link>

        {(badges.length > 0 || product.saleActive) && (
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex max-w-[calc(100%-4rem)] flex-wrap gap-1.5">
            {product.saleActive && product.discountPercent > 0 && (
              <Badge tone="red">-{product.discountPercent}%</Badge>
            )}
            {badges.map((badge) => (
              <Badge key={badge.label} tone={badge.tone}>
                {badge.label}
              </Badge>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setSaved((current) => !current)}
          aria-pressed={saved}
          aria-label={
            saved
              ? `Remove ${product.name} from your saved items`
              : `Save ${product.name} to your saved items`
          }
          title={saved ? "Saved" : "Save for later"}
          className="absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-full bg-white/95 text-ink-500 shadow-soft backdrop-blur transition-all duration-200 hover:text-rose-500 active:scale-90"
        >
          <Heart
            className={`size-4 transition-colors ${
              saved ? "fill-rose-500 text-rose-500" : ""
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-0.5 pb-1 pt-3 sm:px-1 sm:pt-3.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-400">
          {product.brand}
          {product.type === "laptop" && product.condition !== "new" && (
            <span> · {product.condition}</span>
          )}
        </p>

        <h3 className="mt-1 text-[13.5px] font-extrabold leading-snug tracking-[-0.01em] text-ink">
          <Link
            to={detailsPath}
            className="line-clamp-1 transition-colors hover:text-brand"
            title={product.name}
          >
            {product.name}
          </Link>
        </h3>

        <p
          className="mt-1 line-clamp-1 text-[10.5px] leading-snug text-ink-500"
          title={summaryText}
        >
          {summaryText}
        </p>

        <div className="mt-2.5">
          <Price value={product.price} oldValue={product.oldPrice} size="md" />
          {product.saleActive && product.discountPercent > 0 && (
            <p className="mt-1 text-[10px] font-bold text-danger">
              Save {product.discountPercent}% — limited-time sale
            </p>
          )}
        </div>

        <div className="mt-auto pt-2.5">
          <StockBadge stock={product.stock} />

          <a
            href={productWhatsAppUrl(product)}
            target="_blank"
            rel="noreferrer"
            className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-dark px-3 text-[12px] font-bold text-white shadow-[0_10px_24px_-14px_rgba(13,21,34,0.8)] transition-all duration-200 hover:bg-navy active:scale-[0.98]"
          >
            <FaWhatsapp
              className="size-4 shrink-0 text-[#4ade80]"
              aria-hidden="true"
            />
            {soldOut ? "Ask Availability" : "Inquire Now"}
          </a>
        </div>
      </div>
    </article>
  );
}
