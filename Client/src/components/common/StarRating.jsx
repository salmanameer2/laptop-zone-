import { Star } from "lucide-react";

const STAR_SIZES = {
  sm: "size-[13px]",
  md: "size-[16px]",
  lg: "size-[18px]",
};

/**
 * Gold star rating with a grey track. Supports decimal ratings
 * (e.g. 4.7 fills 94% of the row).
 */
export default function StarRating({
  rating = 5,
  reviews,
  size = "sm",
  showValue = false,
  className = "",
}) {
  const starClass = STAR_SIZES[size] || STAR_SIZES.sm;
  const percent = Math.max(0, Math.min(100, (Number(rating) / 5) * 100));
  const stars = Array.from({ length: 5 });

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span
        className="relative inline-flex"
        role="img"
        aria-label={`Rated ${rating} out of 5`}
      >
        <span className="flex gap-0.5 text-slate-300">
          {stars.map((_, index) => (
            <Star
              key={index}
              aria-hidden="true"
              strokeWidth={0}
              className={`${starClass} shrink-0 fill-current`}
            />
          ))}
        </span>
        <span
          className="absolute inset-y-0 left-0 flex overflow-hidden text-gold"
          style={{ width: `${percent}%` }}
        >
          <span className="flex shrink-0 gap-0.5">
            {stars.map((_, index) => (
              <Star
                key={index}
                aria-hidden="true"
                strokeWidth={0}
                className={`${starClass} shrink-0 fill-current`}
              />
            ))}
          </span>
        </span>
      </span>

      {showValue && (
        <span className="text-[11px] font-bold text-ink">
          {Number(rating).toFixed(1)}
        </span>
      )}
      {reviews !== undefined && (
        <span className="text-[11px] font-medium text-ink-400">({reviews})</span>
      )}
    </span>
  );
}
