const TONES = {
  red: "bg-danger text-white",
  violet: "bg-violet text-white",
  blue: "bg-brand text-white",
  green: "bg-[#0f9d58] text-white",
  amber: "bg-warning text-[#231a05]",
  slate: "bg-ink-700 text-white",
  navy: "bg-navy text-white",
};

const SIZES = {
  sm: "px-2 py-[4px] text-[10px]",
  md: "px-2.5 py-1.5 text-[11px]",
};

/** Small solid badge used on product images (e.g. "Best Seller"). */
export default function Badge({
  tone = "blue",
  size = "sm",
  children,
  className = "",
}) {
  return (
    <span
      className={`inline-flex items-center rounded-[6px] font-bold leading-none tracking-wide ${
        TONES[tone] || TONES.blue
      } ${SIZES[size] || SIZES.sm} ${className}`}
    >
      {children}
    </span>
  );
}
