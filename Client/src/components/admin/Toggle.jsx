/**
 * Accessible on/off switch used for "Featured product" style toggles.
 */
export default function Toggle({
  id,
  checked,
  onChange,
  label,
  description,
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block cursor-pointer text-[12.5px] font-bold text-ink"
        >
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-[11.5px] leading-snug text-ink-500">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 ${
          checked ? "bg-brand" : "bg-ink-400/45"
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block size-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-[23px]" : "translate-x-[3px]"
          }`}
        />
      </button>
    </div>
  );
}
