import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const TONES = {
  success: {
    wrap: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: CheckCircle2,
  },
  error: {
    wrap: "border-rose-200 bg-rose-50 text-rose-800",
    icon: AlertCircle,
  },
  info: {
    wrap: "border-brand/20 bg-brand-light text-brand-dark",
    icon: Info,
  },
};

/** Inline feedback banner for admin forms and actions. */
export default function Notice({
  tone = "success",
  children,
  onDismiss,
  className = "",
}) {
  const config = TONES[tone] || TONES.info;
  const Icon = config.icon;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12px] font-semibold leading-relaxed ${config.wrap} ${className}`}
    >
      <Icon className="mt-px size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="grid size-5 shrink-0 place-items-center rounded-full transition-colors hover:bg-black/5"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
