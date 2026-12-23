import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mail,
  MailOpen,
  MessageSquareText,
  Package,
  Phone,
  Save,
  StickyNote,
  Trash2,
  User,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import StatusBadge from "../../components/admin/StatusBadge";
import Notice from "../../components/admin/Notice";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import EmptyState from "../../components/common/EmptyState";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";
import {
  deleteInquiry,
  fetchAdminInquiry,
  updateInquiryNotes,
  updateInquiryRead,
  updateInquiryStatus,
} from "../../services/inquiryService";
import { fetchAdminProduct } from "../../services/productService";
import { fetchInventoryItem } from "../../services/inventoryService";
import { notifyAdminDataChanged } from "../../utils/adminEvents";
import { formatDateTime, handleImageError, initialsOf } from "../../utils/admin";
import { INQUIRY_STATUS_OPTIONS } from "../../utils/adminConfig";
import { formatPKR } from "../../utils/format";

const CARD =
  "rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-6";

const STATUS_BUTTONS = {
  new: {
    idle: "border-line bg-white text-ink-700 hover:border-brand/35 hover:bg-brand-light",
    active:
      "border-brand bg-brand-light text-brand shadow-[inset_0_0_0_1px_var(--color-brand)]",
    dot: "bg-brand",
  },
  in_progress: {
    idle: "border-line bg-white text-ink-700 hover:border-amber-300 hover:bg-amber-50",
    active:
      "border-amber-400 bg-amber-50 text-amber-700 shadow-[inset_0_0_0_1px_var(--color-warning)]",
    dot: "bg-amber-400",
  },
  resolved: {
    idle: "border-line bg-white text-ink-700 hover:border-emerald-300 hover:bg-emerald-50",
    active:
      "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-[inset_0_0_0_1px_var(--color-success)]",
    dot: "bg-emerald-500",
  },
};

const STATUS_HINTS = {
  new: "Just arrived — no reply sent yet.",
  in_progress: "You have replied or are preparing a quote.",
  resolved: "The question is answered and closed.",
};

/** Single inquiry view backed by the admin inquiries API. */
export default function AdminInquiryDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState(null);
  const [inquiry, setInquiry] = useState(null);
  const [tick, setTick] = useState(0);
  const requestRef = useRef(0);

  const [relatedProduct, setRelatedProduct] = useState(null);
  const [relatedInventory, setRelatedInventory] = useState(null);
  const [relatedLoading, setRelatedLoading] = useState(false);

  const [notice, setNotice] = useState(null);
  const [readSaving, setReadSaving] = useState(false);
  const [statusSaving, setStatusSaving] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");
  const [notesSaving, setNotesSaving] = useState(false);

  usePageTitle(
    inquiry ? `Admin · ${inquiry.reference}` : "Admin · Inquiry Details",
  );

  const loadRelated = useCallback(async (productId, requestId) => {
    if (!productId) return;
    const [productResult, inventoryResult] = await Promise.allSettled([
      fetchAdminProduct(productId),
      fetchInventoryItem(productId),
    ]);
    if (requestId !== requestRef.current) return;
    setRelatedProduct(
      productResult.status === "fulfilled" ? productResult.value : null,
    );
    setRelatedInventory(
      inventoryResult.status === "fulfilled" ? inventoryResult.value : null,
    );
    setRelatedLoading(false);
  }, []);

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active || requestId !== requestRef.current) return null;
        setStatus("loading");
        setLoadError(null);
        setInquiry(null);
        setRelatedProduct(null);
        setRelatedInventory(null);
        setRelatedLoading(false);
        setNotice(null);
        return fetchAdminInquiry(id);
      })
      .then((loaded) => {
        if (loaded === null || !active || requestId !== requestRef.current) {
          return;
        }
        setInquiry(loaded);
        setNotesDraft(loaded.internalNotes || "");
        setStatus("ready");
        if (loaded.productId) {
          setRelatedLoading(true);
          loadRelated(loaded.productId, requestId);
        }
      })
      .catch((error) => {
        if (!active || requestId !== requestRef.current) return;
        if (error?.isNotFound) {
          setStatus("notfound");
          return;
        }
        setLoadError(error);
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [id, tick, loadRelated]);

  async function handleStatusChange(nextStatus) {
    if (!inquiry || nextStatus === inquiry.status || statusSaving) return;
    setStatusSaving(nextStatus);
    setNotice(null);
    try {
      const updated = await updateInquiryStatus(inquiry.id, nextStatus);
      setInquiry(updated);
      const label =
        INQUIRY_STATUS_OPTIONS.find((option) => option.value === nextStatus)
          ?.label || nextStatus;
      setNotice({
        tone: "success",
        message: `Status updated to "${label}".`,
      });
      notifyAdminDataChanged();
    } catch (error) {
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The inquiry status could not be updated. Please try again.",
      });
    } finally {
      setStatusSaving("");
    }
  }

  async function handleReadToggle() {
    if (!inquiry || readSaving) return;
    setReadSaving(true);
    setNotice(null);
    try {
      const updated = await updateInquiryRead(inquiry.id, !inquiry.isRead);
      setInquiry(updated);
      setNotice({
        tone: "success",
        message: updated.isRead
          ? "Inquiry marked as read."
          : "Inquiry marked as unread.",
      });
      notifyAdminDataChanged();
    } catch (error) {
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The inquiry could not be updated. Please try again.",
      });
    } finally {
      setReadSaving(false);
    }
  }

  async function handleSaveNotes() {
    if (!inquiry || notesSaving) return;
    setNotesSaving(true);
    setNotice(null);
    try {
      const updated = await updateInquiryNotes(inquiry.id, notesDraft.trim());
      setInquiry(updated);
      setNotesDraft(updated.internalNotes || "");
      setNotice({
        tone: "success",
        message: "Internal notes saved. They are visible to admins only.",
      });
      notifyAdminDataChanged();
    } catch (error) {
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The internal notes could not be saved. Please try again.",
      });
    } finally {
      setNotesSaving(false);
    }
  }

  async function confirmDelete() {
    if (!inquiry || deleting) return;
    setDeleting(true);
    try {
      await deleteInquiry(inquiry.id);
      notifyAdminDataChanged();
      navigate("/admin/inquiries", {
        state: {
          notice: `Inquiry from ${inquiry.name} was deleted.`,
        },
      });
    } catch (error) {
      setDeleteOpen(false);
      setDeleting(false);
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The inquiry could not be deleted. Please try again.",
      });
    }
  }

  if (status === "loading") {
    return (
      <>
        <AdminPageHeader
          eyebrow="Customers"
          title="Inquiry Details"
          back={{ to: "/admin/inquiries", label: "Back to Inquiries" }}
        />
        <AdminLoadingBlock label="Loading inquiry" rows={6} />
      </>
    );
  }

  if (status === "notfound") {
    return (
      <>
        <AdminPageHeader
          eyebrow="Customers"
          title="Inquiry Not Found"
          back={{ to: "/admin/inquiries", label: "Back to Inquiries" }}
        />
        <div className={`${CARD} p-3`}>
          <EmptyState
            icon={MessageSquareText}
            title="We couldn't find that inquiry"
            description="It may have been deleted, or the link may be incorrect. Go back to the list to open another inquiry."
            headingLevel="h2"
            headingClassName="text-[16px]"
            action={
              <Button to="/admin/inquiries" variant="blue" shape="rounded" size="sm">
                Back to Inquiries
              </Button>
            }
          />
        </div>
      </>
    );
  }

  if (status === "error" || !inquiry) {
    return (
      <>
        <AdminPageHeader
          eyebrow="Customers"
          title="Inquiry Details"
          back={{ to: "/admin/inquiries", label: "Back to Inquiries" }}
        />
        <AdminErrorPanel
          title="Couldn't load this inquiry"
          message={loadError?.message}
          isServerUnavailable={Boolean(loadError?.isServerUnavailable)}
          onRetry={() => setTick((value) => value + 1)}
        />
      </>
    );
  }

  const replyHref = `mailto:${inquiry.email}?subject=${encodeURIComponent(
    `Re: ${inquiry.subject}`,
  )}`;
  const telHref = `tel:${inquiry.phone.replace(/[^\d+]/g, "")}`;
  const whatsappDigits = String(inquiry.whatsapp || "").replace(/\D/g, "");
  const whatsappHref = whatsappDigits ? `https://wa.me/${whatsappDigits}` : "";
  const notesDirty = notesDraft.trim() !== (inquiry.internalNotes || "").trim();
  const hasWholesaleDetails = Boolean(
    inquiry.businessName ||
      inquiry.contactPerson ||
      inquiry.whatsapp ||
      inquiry.productOfInterest ||
      inquiry.estimatedQuantity,
  );
  const statusLabel =
    INQUIRY_STATUS_OPTIONS.find((option) => option.value === inquiry.status)
      ?.label || inquiry.status;

  return (
    <>
      <AdminPageHeader
        back={{ to: "/admin/inquiries", label: "Back to Inquiries" }}
        eyebrow={`Customers · ${inquiry.reference}`}
        title={`Inquiry from ${inquiry.name}`}
        description={inquiry.subject}
        actions={
          <>
            <button
              type="button"
              onClick={handleReadToggle}
              disabled={readSaving}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-ink/15 bg-white px-5 text-[13px] font-semibold text-ink transition-colors hover:border-ink/35 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-55"
            >
              {readSaving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : inquiry.read ? (
                <Mail className="size-4" aria-hidden="true" />
              ) : (
                <MailOpen className="size-4" aria-hidden="true" />
              )}
              {inquiry.read ? "Mark as unread" : "Mark as read"}
            </button>
            <Button href={replyHref} variant="blue" shape="rounded" size="md">
              <Mail className="size-4" aria-hidden="true" />
              Reply by Email
            </Button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-rose-200 bg-white px-5 text-[13px] font-semibold text-rose-600 transition-colors hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:pointer-events-none disabled:opacity-55"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </button>
          </>
        }
      />

      {notice && (
        <Notice
          tone={notice.tone}
          onDismiss={() => setNotice(null)}
          className="mb-4"
        >
          {notice.message}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* ------------------------------------------------- left column */}
        <div className="min-w-0 space-y-5">
          <section className={CARD} aria-labelledby="inquiry-message">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand to-violet text-[13px] font-extrabold text-white">
                  {initialsOf(inquiry.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold tracking-[-0.01em] text-ink">
                    {inquiry.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-ink-500">
                    {inquiry.email}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge kind="type" value={inquiry.type} />
                <StatusBadge kind="inquiry" value={inquiry.status} />
                <StatusBadge
                  kind="read"
                  value={inquiry.read ? "read" : "unread"}
                />
              </div>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-400">
                Subject
              </p>
              <h2
                id="inquiry-message"
                className="mt-1 text-[16px] font-extrabold leading-snug tracking-[-0.015em] text-ink"
              >
                {inquiry.subject}
              </h2>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-ink-500">
                <CalendarClock className="size-3.5" aria-hidden="true" />
                Received {formatDateTime(inquiry.createdAt)}
              </p>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-surface/60 p-4">
              <p className="whitespace-pre-line text-[13px] leading-[1.75] text-ink-700">
                {inquiry.message}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button href={replyHref} variant="primary" shape="rounded" size="sm">
                <Mail className="size-3.5" aria-hidden="true" />
                Reply to {inquiry.email.split("@")[0]}
              </Button>
              <Button href={telHref} variant="outline" shape="rounded" size="sm">
                <Phone className="size-3.5" aria-hidden="true" />
                Call {inquiry.phone}
              </Button>
              {whatsappHref && (
                <Button
                  href={whatsappHref}
                  external
                  variant="whatsapp"
                  shape="rounded"
                  size="sm"
                >
                  <FaWhatsapp className="size-4" aria-hidden="true" />
                  WhatsApp {inquiry.whatsapp}
                </Button>
              )}
            </div>
          </section>

          {(inquiry.type === "wholesale" || hasWholesaleDetails) && (
            <section className={CARD} aria-labelledby="inquiry-wholesale">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2
                  id="inquiry-wholesale"
                  className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                >
                  Wholesale &amp; Business Details
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet/10 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-violet-dark">
                  <Building2 className="size-3" aria-hidden="true" />
                  Bulk inquiry
                </span>
              </div>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 text-[12px] sm:grid-cols-2">
                <div>
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Business name
                  </dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {inquiry.businessName || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Contact person
                  </dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {inquiry.contactPerson || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    WhatsApp number
                  </dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {whatsappHref ? (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noreferrer"
                        className="text-whatsapp-dark underline-offset-2 hover:underline"
                      >
                        {inquiry.whatsapp}
                      </a>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Estimated quantity
                  </dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {inquiry.estimatedQuantity
                      ? `${inquiry.estimatedQuantity} unit${
                          inquiry.estimatedQuantity === 1 ? "" : "s"
                        }`
                      : "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Product of interest
                  </dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {inquiry.productOfInterest || "—"}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 rounded-xl border border-line bg-surface/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-ink-500">
                Wholesale prices are private and never shown on the public
                website. There is no online wholesale ordering — reply with a
                quote and confirm availability directly.
              </p>
            </section>
          )}

          {/* Related product */}
          <section className={CARD} aria-labelledby="inquiry-product">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2
                id="inquiry-product"
                className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
              >
                Related Product
              </h2>
              <StatusBadge kind="type" value={inquiry.type} />
            </div>

            {!inquiry.productId ? (
              <div className="flex items-start gap-3 rounded-xl border border-dashed border-line bg-surface/50 px-4 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-ink-400 shadow-sm">
                  <MessageSquareText className="size-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-ink">
                    {inquiry.type === "wholesale"
                      ? "Wholesale inquiry — no specific product"
                      : "General inquiry — no specific product"}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-500">
                    This customer used the{" "}
                    {inquiry.type === "wholesale"
                      ? "wholesale"
                      : "general"}{" "}
                    contact form instead of asking about a particular item.
                  </p>
                </div>
              </div>
            ) : relatedProduct ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <img
                  src={relatedProduct.images[0] || "/images/hero-laptop.jpg"}
                  onError={handleImageError()}
                  alt=""
                  className="aspect-[5/4] w-full shrink-0 rounded-xl border border-line bg-surface object-cover sm:w-40"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-extrabold tracking-[-0.01em] text-ink">
                    {relatedProduct.name}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-ink-500">
                    {relatedProduct.categoryName} · {relatedProduct.sku} ·{" "}
                    {relatedProduct.brand}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <StatusBadge
                      kind="product"
                      value={relatedProduct.status}
                    />
                    {relatedInventory && (
                      <StatusBadge
                        kind="stock"
                        value={relatedInventory.stockLevel}
                      />
                    )}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px]">
                    <div>
                      <dt className="text-ink-400">Retail price</dt>
                      <dd className="font-extrabold text-ink">
                        {formatPKR(relatedProduct.retailPrice)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-400">
                        Wholesale price{" "}
                        <span className="font-bold text-violet-dark">
                          (private)
                        </span>
                      </dt>
                      <dd className="font-extrabold text-violet-dark">
                        {formatPKR(relatedProduct.wholesalePrice)}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      to={`/admin/products/edit/${relatedProduct.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[11.5px] font-bold text-ink-700 transition-colors hover:border-brand/35 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      <Package className="size-3.5" aria-hidden="true" />
                      Open product
                    </Link>
                    <Link
                      to="/admin/inventory"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[11.5px] font-bold text-ink-700 transition-colors hover:border-brand/35 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      Check inventory
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-dashed border-line bg-surface/50 px-4 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-ink-400 shadow-sm">
                  {relatedLoading ? (
                    <Loader2 className="size-[18px] animate-spin" aria-hidden="true" />
                  ) : (
                    <Package className="size-[18px]" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-ink">
                    {inquiry.productName || "Related product"}
                  </p>
                  {inquiry.productSku && (
                    <p className="mt-0.5 font-mono text-[11px] text-ink-500">
                      {inquiry.productSku}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-500">
                    {relatedLoading
                      ? "Loading product details…"
                      : "This product is no longer in the catalogue. The customer's original message is still shown above."}
                  </p>
                  <div className="mt-2.5">
                    <Link
                      to="/admin/inventory"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[11.5px] font-bold text-ink-700 transition-colors hover:border-brand/35 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      Check inventory
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* ------------------------------------------------ right column */}
        <div className="min-w-0 space-y-5">
          <section className={CARD} aria-labelledby="inquiry-status">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2
                id="inquiry-status"
                className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
              >
                Update Status
              </h2>
              <StatusBadge kind="inquiry" value={inquiry.status} />
            </div>

            <div className="space-y-2" role="group" aria-label="Inquiry status">
              {INQUIRY_STATUS_OPTIONS.map((option) => {
                const active = inquiry.status === option.value;
                const savingThis = statusSaving === option.value;
                const style = STATUS_BUTTONS[option.value];
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    disabled={Boolean(statusSaving)}
                    onClick={() => handleStatusChange(option.value)}
                    className={`flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-60 ${
                      active ? style.active : style.idle
                    }`}
                  >
                    <span
                      className={`mt-1 size-2 shrink-0 rounded-full ${style.dot}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-[12.5px] font-extrabold">
                        {option.label}
                        {savingThis ? (
                          <Loader2
                            className="size-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          active && (
                            <CheckCircle2
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          )
                        )}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-medium leading-snug opacity-70">
                        {STATUS_HINTS[option.value]}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-400">
              Current status:{" "}
              <span className="font-bold text-ink-600">{statusLabel}</span>.
              Status changes are saved to the database immediately.
            </p>
          </section>

          <section className={CARD} aria-labelledby="inquiry-info">
            <h2
              id="inquiry-info"
              className="mb-4 text-[14px] font-extrabold tracking-[-0.01em] text-ink"
            >
              Inquiry Info
            </h2>
            <dl className="space-y-3.5 text-[12px]">
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                  <User className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Reference
                  </dt>
                  <dd className="mt-0.5 font-mono font-bold text-ink">
                    {inquiry.reference}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                  <Mail className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Email
                  </dt>
                  <dd className="mt-0.5">
                    <a
                      href={`mailto:${inquiry.email}`}
                      className="break-all font-semibold text-ink transition-colors hover:text-brand"
                    >
                      {inquiry.email}
                    </a>
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                  <Phone className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Phone
                  </dt>
                  <dd className="mt-0.5">
                    <a
                      href={telHref}
                      className="font-semibold text-ink transition-colors hover:text-brand"
                    >
                      {inquiry.phone}
                    </a>
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-500">
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
                    Received
                  </dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {formatDateTime(inquiry.createdAt)}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-4 border-t border-line pt-4">
              <button
                type="button"
                onClick={handleReadToggle}
                disabled={readSaving}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-white text-[12px] font-bold text-ink-700 transition-colors hover:border-brand/35 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-55"
              >
                {readSaving ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : inquiry.read ? (
                  <Mail className="size-3.5" aria-hidden="true" />
                ) : (
                  <MailOpen className="size-3.5" aria-hidden="true" />
                )}
                {inquiry.read ? "Mark as unread" : "Mark as read"}
              </button>
            </div>
          </section>

          <section className={CARD} aria-labelledby="inquiry-notes">
            <div className="mb-3 flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                <StickyNote className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="inquiry-notes"
                  className="text-[14px] font-extrabold tracking-[-0.01em] text-ink"
                >
                  Internal Notes
                </h2>
                <p className="mt-0.5 text-[11.5px] text-ink-500">
                  Admin-only follow-up notes. Never shown on the public website
                  or in the customer receipt.
                </p>
              </div>
            </div>
            <label htmlFor="inquiry-internal-notes" className="sr-only">
              Internal notes
            </label>
            <textarea
              id="inquiry-internal-notes"
              rows={5}
              maxLength={2000}
              value={notesDraft}
              onChange={(event) => setNotesDraft(event.target.value)}
              placeholder="e.g. Quoted PKR 178,000 for 20 units on WhatsApp; follow up Friday."
              className="field min-h-[110px] resize-y text-[12.5px] leading-relaxed"
              aria-describedby="inquiry-notes-hint"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <p id="inquiry-notes-hint" className="text-[10.5px] text-ink-400">
                {notesDraft.trim().length}/2000 characters
              </p>
              {notesDirty && (
                <span className="text-[10.5px] font-bold uppercase tracking-wide text-amber-700">
                  Unsaved changes
                </span>
              )}
            </div>
            <Button
              type="button"
              variant="blue"
              shape="rounded"
              size="sm"
              className="mt-3 w-full"
              onClick={handleSaveNotes}
              disabled={notesSaving || !notesDirty}
            >
              {notesSaving ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-3.5" aria-hidden="true" />
              )}
              {notesSaving ? "Saving notes…" : "Save internal notes"}
            </Button>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete this inquiry?"
        description={`The inquiry from ${inquiry.name} (“${inquiry.subject}”) will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete inquiry"
      />
    </>
  );
}
