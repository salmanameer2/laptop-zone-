import { Search, X } from "lucide-react";

/** Search box for admin toolbars with an optional clear button. */
export default function AdminSearchInput({
  id,
  value,
  onChange,
  placeholder = "Search...",
  ariaLabel,
  className = "w-full sm:w-72 lg:w-80",
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400"
        aria-hidden="true"
      />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="field h-10 py-0 pl-9 pr-9 text-[12.5px]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-ink-400 transition-colors hover:bg-surface hover:text-ink"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
