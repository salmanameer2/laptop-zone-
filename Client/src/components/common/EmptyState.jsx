import { Package } from "lucide-react";

/** Friendly empty state for lists, filters and search results. */
export default function EmptyState({
  icon: Icon = Package,
  title = "Nothing here yet",
  description,
  action,
  headingLevel: Heading = "h3",
  headingClassName = "text-base",
  className = "",
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-14 text-center ${className}`}
    >
      <span className="grid size-14 place-items-center rounded-full bg-white text-ink-400 shadow-soft">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <Heading
        className={`mt-4 font-bold tracking-[-0.01em] text-ink ${headingClassName}`}
      >
        {title}
      </Heading>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-500">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
