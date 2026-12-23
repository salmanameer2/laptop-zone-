import { ChevronLeft, ChevronRight } from "lucide-react";

/** Simple numbered pagination. Renders nothing for a single page. */
export default function Pagination({
  page,
  totalPages,
  onPageChange,
  className = "",
}) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);
  const arrowClass =
    "grid size-9 place-items-center rounded-full border border-line text-ink-600 transition-colors hover:border-ink/25 hover:text-ink disabled:pointer-events-none disabled:opacity-40";

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-center gap-1.5 ${className}`}
    >
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className={arrowClass}
      >
        <ChevronLeft className="size-4" />
      </button>

      {pages.map((item) => {
        const isActive = item === page;
        return (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-label={`Page ${item}`}
            aria-current={isActive ? "page" : undefined}
            className={`size-9 rounded-full text-[13px] font-bold transition-colors ${
              isActive
                ? "bg-dark text-white"
                : "border border-line text-ink-600 hover:border-ink/25 hover:text-ink"
            }`}
          >
            {item}
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className={arrowClass}
      >
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}
