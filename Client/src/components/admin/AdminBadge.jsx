const TONES = {
  blue: "bg-brand-light text-brand ring-brand/15",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/20",
  rose: "bg-rose-50 text-rose-700 ring-rose-600/15",
  violet: "bg-violet/10 text-violet-dark ring-violet/15",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/15",
};

/** Soft pill label used across admin tables, cards and detail views. */
export default function AdminBadge({
  tone = "slate",
  dot = false,
  children,
  className = "",
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold leading-none ring-1 ring-inset ${
        TONES[tone] || TONES.slate
      } ${className}`}
    >
      {dot && (
        <span
          className="size-1.5 shrink-0 rounded-full bg-current"
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
