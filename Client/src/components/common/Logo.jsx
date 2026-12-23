import { useId } from "react";
import { Link } from "react-router-dom";

/**
 * Laptop Zone brand mark + wordmark.
 * The icon is a blue-to-violet hexagon with a stylised white laptop.
 */
export default function Logo({
  compact = false,
  onClick,
  className = "",
  inverse = false,
  to = "/",
}) {
  const gradientId = useId().replace(/:/g, "");

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={
        to === "/admin"
          ? "Laptop Zone By JK — Admin Dashboard"
          : "Laptop Zone By JK — Home"
      }
      className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}
    >
      <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2F7BFF" />
            <stop offset="1" stopColor="#692FFF" />
          </linearGradient>
        </defs>
        <path
          d="M24 2.5 43 13.4v21.2L24 45.5 5 34.6V13.4L24 2.5Z"
          fill={`url(#${gradientId})`}
        />
        <rect x="14" y="15" width="20" height="13" rx="2.4" fill="#fff" />
        <path d="M10.5 32.2h27l-2.3 3.3H12.8l-2.3-3.3Z" fill="#fff" opacity=".92" />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`text-[21px] font-extrabold leading-none tracking-[-0.03em] sm:text-[23px] ${
            inverse ? "text-white" : "text-ink"
          }`}
        >
          Laptop
          <span className={inverse ? "text-[#8fb2ff]" : "text-brand"}>
            Zone
          </span>
        </span>
        {!compact && (
          <span
            className={`mt-[5px] text-[8px] font-bold uppercase leading-none tracking-[0.3em] ${
              inverse ? "text-white/45" : "text-ink-500"
            }`}
          >
            By JK
          </span>
        )}
      </span>
    </Link>
  );
}
