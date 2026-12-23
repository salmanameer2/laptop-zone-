import { useState } from "react";
import Badge from "../common/Badge";

/**
 * Product image gallery with a large main image, badge overlay and
 * thumbnails (when a product has more than one image).
 */
export default function ProductGallery({ product }) {
  const images =
    product.images?.length > 0
      ? product.images
      : ["/images/categories/business.jpg"];
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = Math.min(activeIndex, images.length - 1);
  const activeImage = images[safeIndex];

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl border border-line bg-surface sm:rounded-3xl">
        <div className="aspect-[5/4] w-full overflow-hidden bg-surface">
          <img
            key={activeImage}
            src={activeImage}
            alt={`${product.name} — view ${safeIndex + 1} of ${images.length}`}
            width="800"
            height="640"
            className="animate-fade-in size-full object-cover"
          />
        </div>

        {(() => {
          const badges =
            product.badges?.length > 0
              ? product.badges
              : product.badge
                ? [product.badge]
                : [];
          return (
            (badges.length > 0 || product.saleActive) && (
              <div className="absolute left-3.5 top-3.5 flex max-w-[calc(100%-2rem)] flex-wrap gap-1.5 sm:left-4 sm:top-4">
                {product.saleActive && product.discountPercent > 0 && (
                  <Badge tone="red" size="md">
                    -{product.discountPercent}% Sale
                  </Badge>
                )}
                {badges.map((badge) => (
                  <Badge key={badge.label} tone={badge.tone} size="md">
                    {badge.label}
                  </Badge>
                ))}
              </div>
            )
          );
        })()}

        {images.length > 1 && (
          <span className="absolute bottom-3.5 right-3.5 rounded-full bg-ink/70 px-3 py-1 text-[10.5px] font-semibold text-white backdrop-blur sm:bottom-4 sm:right-4">
            {safeIndex + 1} / {images.length}
          </span>
        )}
      </div>

      {images.length > 1 && (
        <div
          role="group"
          aria-label="Product image thumbnails"
          className="mt-3 flex gap-3"
        >
          {images.map((image, index) => {
            const selected = safeIndex === index;
            return (
              <button
                key={image}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Show image ${index + 1} of ${images.length}`}
                aria-pressed={selected}
                className={`relative aspect-square w-[76px] overflow-hidden rounded-xl border-2 bg-surface transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 sm:w-[88px] ${
                  selected
                    ? "border-brand ring-2 ring-brand/15"
                    : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <img
                  src={image}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
