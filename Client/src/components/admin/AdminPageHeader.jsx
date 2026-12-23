import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

/**
 * Page heading used at the top of every admin page:
 * optional back link, title, short description and right-aligned actions.
 */
export default function AdminPageHeader({
  title,
  description,
  eyebrow,
  actions,
  back,
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link
          to={back.to}
          className="mb-3 inline-flex items-center gap-1.5 text-[12px] font-bold text-ink-500 transition-colors hover:text-brand"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {back.label}
        </Link>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-brand">
              {eyebrow}
            </p>
          )}
          <h1 className="text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-600">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
