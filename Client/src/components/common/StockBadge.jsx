import { getStockInfo } from "../../utils/format";

const SIZES = {
  sm: "text-[11px]",
  md: "text-[12.5px]",
};

/** Coloured dot + label: In Stock / Only X left / Out of Stock. */
export default function StockBadge({
  stock,
  showDot = true,
  size = "sm",
  className = "",
}) {
  const info = getStockInfo(stock);

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold ${SIZES[size] || SIZES.sm} ${info.textClass} ${className}`}
    >
      {showDot && (
        <span
          className={`size-1.5 shrink-0 rounded-full ${info.dotClass}`}
          aria-hidden="true"
        />
      )}
      {info.label}
    </span>
  );
}
