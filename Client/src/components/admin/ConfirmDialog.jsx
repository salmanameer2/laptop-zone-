import { AlertTriangle } from "lucide-react";
import Button from "../common/Button";
import AdminModal from "./AdminModal";

/**
 * Small confirmation dialog used before deleting products, categories and
 * inquiries. "danger" shows a red confirm button; "primary" uses brand blue.
 * Supports async confirmation through `busy` and `confirmDisabled`.
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Are you sure?",
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  confirmDisabled = false,
}) {
  const danger = tone === "danger";

  function handleClose() {
    if (busy) return;
    onClose();
  }

  return (
    <AdminModal
      open={open}
      onClose={handleClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            shape="rounded"
            onClick={handleClose}
            disabled={busy}
          >
            {cancelLabel}
          </Button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            className={`inline-flex h-9 items-center justify-center rounded-[10px] px-4 text-xs font-semibold text-white transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
              danger
                ? "bg-rose-600 shadow-[0_10px_24px_-12px_rgba(225,29,72,0.8)] hover:bg-rose-700 focus-visible:ring-rose-500/50"
                : "bg-brand shadow-[0_10px_24px_-12px_rgba(29,91,240,0.8)] hover:bg-brand-dark focus-visible:ring-brand/50"
            }`}
          >
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            danger ? "bg-rose-50 text-rose-600" : "bg-brand-light text-brand"
          }`}
        >
          <AlertTriangle className="size-[18px]" aria-hidden="true" />
        </span>
        <p className="pt-0.5 text-[12.5px] leading-relaxed text-ink-600">
          {description}
        </p>
      </div>
    </AdminModal>
  );
}
