import { Link } from "react-router-dom";

const VARIANTS = {
  primary:
    "bg-dark text-white shadow-[0_10px_24px_-12px_rgba(13,21,34,0.7)] hover:bg-navy active:bg-dark",
  blue: "bg-brand text-white shadow-[0_10px_24px_-12px_rgba(29,91,240,0.8)] hover:bg-brand-dark",
  outline:
    "border border-ink/15 bg-white text-ink hover:border-ink/35 hover:bg-surface",
  white: "bg-white text-ink shadow-soft hover:bg-white/90",
  ghost: "text-ink hover:bg-surface hover:text-brand",
  whatsapp:
    "bg-whatsapp-dark text-white shadow-[0_10px_24px_-12px_rgba(29,168,81,0.8)] hover:bg-[#178c43]",
};

const SIZES = {
  sm: "h-9 px-4 text-xs",
  md: "h-11 px-5 text-[13px]",
  lg: "h-12 px-6 text-sm sm:h-[52px] sm:px-7 sm:text-[15px]",
};

/**
 * Reusable pill/rounded button.
 * - `to`   -> renders a React Router link
 * - `href` -> renders an anchor (pass `external` for new tab)
 * - default -> renders a <button>
 */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  shape = "pill",
  to,
  href,
  external = false,
  className = "",
  ...rest
}) {
  const classes = [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold leading-none transition-all duration-200 active:scale-[0.98]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2",
    "disabled:pointer-events-none disabled:opacity-55",
    shape === "pill" ? "rounded-full" : "rounded-[10px]",
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    className,
  ].join(" ");

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  if (href) {
    const externalProps = external
      ? { target: "_blank", rel: "noreferrer" }
      : {};
    return (
      <a href={href} className={classes} {...externalProps} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  );
}
