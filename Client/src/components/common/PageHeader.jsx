import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

/**
 * Soft blue page header with breadcrumb, eyebrow, title and description.
 * Used on inner pages to extend the reference's visual language.
 */
export default function PageHeader({
  eyebrow,
  title,
  description,
  breadcrumb = [],
}) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-linear-to-b from-hero via-[#F5F8FF] to-white">
      <div
        className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-brand/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-violet/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="container-x relative py-9 sm:py-12">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-ink-500"
        >
          <Link to="/" className="transition-colors hover:text-brand">
            Home
          </Link>
          {breadcrumb.map((item, index) => (
            <Fragment key={`${item.label}-${index}`}>
              <ChevronRight
                className="size-3.5 shrink-0 text-ink-400"
                aria-hidden="true"
              />
              {item.to ? (
                <Link
                  to={item.to}
                  className="transition-colors hover:text-brand"
                >
                  {item.label}
                </Link>
              ) : (
                <span className="font-semibold text-ink" aria-current="page">
                  {item.label}
                </span>
              )}
            </Fragment>
          ))}
        </nav>

        {eyebrow && (
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-brand">
            {eyebrow}
          </p>
        )}
        <h1 className="max-w-3xl text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[36px] lg:text-[42px]">
          {title}
        </h1>
        {description && (
          <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-ink-600 sm:text-[15px]">
            {description}
          </p>
        )}
      </div>
    </section>
  );
}
