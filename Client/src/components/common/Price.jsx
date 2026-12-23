import { formatNumber } from "../../utils/format";

const MAIN_SIZES = {
  sm: "text-[15px]",
  md: "text-[19px]",
  lg: "text-[30px] sm:text-[34px]",
  xl: "text-[32px] sm:text-[38px]",
};

const PKR_SIZES = {
  sm: "text-[9px]",
  md: "text-[10px]",
  lg: "text-xs",
  xl: "text-sm",
};

const OLD_SIZES = {
  sm: "text-[11px]",
  md: "text-[12px]",
  lg: "text-base",
  xl: "text-lg",
};

/**
 * Retail price display: small "PKR" prefix + bold amount, with an optional
 * strikethrough "was" price. Never used for wholesale prices.
 */
export default function Price({
  value,
  oldValue,
  size = "md",
  showOld = true,
  className = "",
}) {
  const hasOld = showOld && oldValue && oldValue > value;

  return (
    <span
      className={`inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${className}`}
    >
      <span
        className={`font-extrabold leading-none tracking-[-0.02em] text-ink ${
          MAIN_SIZES[size] || MAIN_SIZES.md
        }`}
      >
        <span
          className={`mr-0.5 align-[0.06em] font-bold tracking-wide text-ink-600 ${
            PKR_SIZES[size] || PKR_SIZES.md
          }`}
        >
          PKR
        </span>
        {formatNumber(value)}
      </span>

      {hasOld && (
        <span
          className={`font-medium leading-none text-ink-400 line-through ${
            OLD_SIZES[size] || OLD_SIZES.md
          }`}
        >
          <span className="sr-only">Was PKR </span>
          {formatNumber(oldValue)}
        </span>
      )}
    </span>
  );
}
