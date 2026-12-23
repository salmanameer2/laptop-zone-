import { ChevronDown } from "lucide-react";

/** Compact styled select used in admin toolbars and filters. */
export default function AdminSelect({
  id,
  value,
  onChange,
  options,
  ariaLabel,
  className = "",
}) {
  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel}
        className="field h-10 cursor-pointer appearance-none py-0 pr-8 text-[12px] font-semibold"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-400"
        aria-hidden="true"
      />
    </div>
  );
}
