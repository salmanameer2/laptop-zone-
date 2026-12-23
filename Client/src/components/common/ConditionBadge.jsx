import { getConditionLabel } from "../../utils/format";

const STYLES = {
  new: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  used: "bg-slate-100 text-slate-700 ring-slate-500/15",
  refurbished: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

/** Soft label showing whether the product is New, Used or Refurbished. */
export default function ConditionBadge({ condition = "new", className = "" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide ring-1 ${
        STYLES[condition] || STYLES.new
      } ${className}`}
    >
      {getConditionLabel(condition)}
    </span>
  );
}
