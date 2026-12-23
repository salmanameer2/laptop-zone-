import { Link } from "react-router-dom";

const TONES = {
  blue: "bg-brand-light text-brand",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  rose: "bg-rose-50 text-rose-600",
  violet: "bg-violet/10 text-violet-dark",
};

/** Summary metric card for the dashboard and inventory overview. */
export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue",
  to,
}) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-ink-400">
            {label}
          </p>
          <p className="mt-2.5 text-[28px] font-extrabold leading-none tracking-[-0.03em] text-ink">
            {value}
          </p>
        </div>
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            TONES[tone] || TONES.blue
          }`}
        >
          {Icon && <Icon className="size-[18px]" aria-hidden="true" />}
        </span>
      </div>
      {hint && (
        <p className="mt-3 text-[11.5px] font-medium leading-snug text-ink-500">
          {hint}
        </p>
      )}
    </>
  );

  const base =
    "block rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)]";

  if (to) {
    return (
      <Link
        to={to}
        className={`${base} transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/25 hover:shadow-card`}
      >
        {inner}
      </Link>
    );
  }

  return <div className={base}>{inner}</div>;
}
