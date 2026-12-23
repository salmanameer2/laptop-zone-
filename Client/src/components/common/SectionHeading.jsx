import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

/**
 * Section title block used across the homepage and inner pages.
 * Optional right-aligned "View all" style link via `action`.
 */
export default function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = "left",
  eyebrowClassName = "text-brand",
  titleClassName = "",
  className = "",
}) {
  const isCentered = align === "center";

  return (
    <div
      className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${
        isCentered ? "text-center sm:flex-col sm:items-center" : ""
      } ${className}`}
    >
      <div className={isCentered ? "mx-auto max-w-2xl" : "max-w-2xl"}>
        {eyebrow && (
          <p
            className={`mb-2.5 text-[11px] font-bold uppercase tracking-[0.22em] ${eyebrowClassName}`}
          >
            {eyebrow}
          </p>
        )}
        <h2
          className={`text-[26px] font-extrabold leading-[1.12] tracking-[-0.025em] text-ink sm:text-[32px] lg:text-[34px] ${titleClassName}`}
        >
          {title}
        </h2>
        {description && (
          <p className="mt-3 text-sm leading-relaxed text-ink-600 sm:text-[15px]">
            {description}
          </p>
        )}
      </div>

      {action && (
        <Link
          to={action.to}
          className={`group inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-bold text-ink transition-colors hover:text-brand ${
            isCentered ? "self-center" : "self-start sm:self-auto"
          }`}
        >
          {action.label}
          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
