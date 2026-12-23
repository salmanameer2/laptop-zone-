import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Eye,
  Loader2,
  Mail,
  MailOpen,
  MessageSquareText,
  RotateCcw,
} from "lucide-react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import AdminSearchInput from "../../components/admin/AdminSearchInput";
import AdminSelect from "../../components/admin/AdminSelect";
import StatusBadge from "../../components/admin/StatusBadge";
import Notice from "../../components/admin/Notice";
import { TableWrap, Th, Td } from "../../components/admin/AdminTable";
import {
  AdminErrorPanel,
  AdminLoadingBlock,
} from "../../components/admin/AdminState";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import usePageTitle from "../../hooks/usePageTitle";
import {
  fetchAdminInquiries,
  updateInquiryRead,
} from "../../services/inquiryService";
import { notifyAdminDataChanged } from "../../utils/adminEvents";
import { formatDate, formatDateTime } from "../../utils/admin";
import {
  INQUIRIES_PER_PAGE,
  INQUIRY_STATUS_OPTIONS,
  INQUIRY_TYPE_OPTIONS,
} from "../../utils/adminConfig";

const CARD =
  "rounded-2xl border border-line bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)]";

const INITIAL_FILTERS = {
  query: "",
  type: "all",
  status: "all",
  read: "all",
  sort: "newest",
};

const EMPTY_SUMMARY = {
  total: null,
  new: null,
  in_progress: null,
  resolved: null,
  unread: null,
  wholesale: null,
};

/** Inquiries listing with server-side search, filters, read toggle and pagination. */
export default function AdminInquiries() {
  usePageTitle("Admin · Inquiries");
  const location = useLocation();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState(() => {
    const text = location.state?.notice;
    return text ? { tone: "success", message: text } : null;
  });

  // Summary counts from lightweight list requests.
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(null);
  const [summaryTick, setSummaryTick] = useState(0);

  // Paged inquiries list.
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [listTick, setListTick] = useState(0);
  const requestRef = useRef(0);

  const [readPendingId, setReadPendingId] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(filters.query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.query]);

  useEffect(() => {
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setSummaryLoading(true);
        setSummaryError(null);
        return Promise.all([
          fetchAdminInquiries({ page: 1, limit: 1 }),
          fetchAdminInquiries({ status: "new", page: 1, limit: 1 }),
          fetchAdminInquiries({ status: "in_progress", page: 1, limit: 1 }),
          fetchAdminInquiries({ status: "resolved", page: 1, limit: 1 }),
          fetchAdminInquiries({ read: "unread", page: 1, limit: 1 }),
          fetchAdminInquiries({ type: "wholesale", page: 1, limit: 1 }),
        ]);
      })
      .then((result) => {
        if (!result || !active) return;
        const [all, fresh, progress, resolved, unread, wholesale] = result;
        setSummary({
          total: all.pagination.total,
          new: fresh.pagination.total,
          in_progress: progress.pagination.total,
          resolved: resolved.pagination.total,
          unread: unread.pagination.total,
          wholesale: wholesale.pagination.total,
        });
      })
      .catch((error) => {
        if (active) setSummaryError(error);
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [summaryTick]);

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    async function load() {
      setListLoading(true);
      setListError(null);
      try {
        const result = await fetchAdminInquiries({
          search: debouncedQuery || undefined,
          type: filters.type !== "all" ? filters.type : undefined,
          status: filters.status !== "all" ? filters.status : undefined,
          read: filters.read !== "all" ? filters.read : undefined,
          sort: filters.sort,
          page,
          limit: INQUIRIES_PER_PAGE,
        });
        if (!active || requestId !== requestRef.current) return;

        const pages = result.pagination.totalPages;
        if (pages === 0 && page > 1) {
          setPage(1);
          return;
        }
        if (pages > 0 && page > pages) {
          setPage(pages);
          return;
        }

        setItems(result.items);
        setTotal(result.pagination.total);
        setTotalPages(pages);
      } catch (error) {
        if (!active || requestId !== requestRef.current) return;
        setItems([]);
        setTotal(0);
        setTotalPages(0);
        setListError(error);
      } finally {
        if (active && requestId === requestRef.current) {
          setListLoading(false);
        }
      }
    }

    Promise.resolve().then(() => {
      if (!active || requestId !== requestRef.current) return null;
      return load();
    });
    return () => {
      active = false;
    };
  }, [
    debouncedQuery,
    filters.read,
    filters.sort,
    filters.status,
    filters.type,
    page,
    listTick,
  ]);

  function updateFilter(key, value) {
    const safeValue = key === "query" ? value.slice(0, 100) : value;
    setFilters((current) => ({ ...current, [key]: safeValue }));
    setPage(1);
  }

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setDebouncedQuery("");
    setPage(1);
  }, []);

  const activeFilterCount =
    (filters.query.trim() ? 1 : 0) +
    (filters.type !== "all" ? 1 : 0) +
    (filters.status !== "all" ? 1 : 0) +
    (filters.read !== "all" ? 1 : 0);
  const hasFilters = activeFilterCount > 0;

  async function handleToggleRead(inquiry) {
    if (readPendingId) return;
    setReadPendingId(inquiry.id);
    try {
      const updated = await updateInquiryRead(inquiry.id, !inquiry.isRead);
      setNotice({
        tone: "success",
        message: `Inquiry from ${inquiry.name} marked as ${
          updated?.isRead ? "read" : "unread"
        }.`,
      });
      notifyAdminDataChanged();
      setListTick((value) => value + 1);
      setSummaryTick((value) => value + 1);
    } catch (error) {
      setNotice({
        tone: "error",
        message:
          error?.message ||
          "The inquiry could not be updated. Please try again.",
      });
    } finally {
      setReadPendingId("");
    }
  }

  const summaryValue = (key) => {
    if (summary[key] != null) return summary[key];
    if (summaryLoading) return "…";
    return "—";
  };

  const summaryCards = [
    { label: "Total", value: summaryValue("total"), tone: "text-ink" },
    { label: "New", value: summaryValue("new"), tone: "text-brand" },
    {
      label: "In Progress",
      value: summaryValue("in_progress"),
      tone: "text-amber-600",
    },
    {
      label: "Resolved",
      value: summaryValue("resolved"),
      tone: "text-emerald-600",
    },
    {
      label: "Wholesale",
      value: summaryValue("wholesale"),
      tone: "text-violet-dark",
    },
    {
      label: "Unread",
      value: summaryValue("unread"),
      tone: "text-violet-dark",
    },
  ];

  const startIndex = (Math.max(page, 1) - 1) * INQUIRIES_PER_PAGE;

  return (
    <>
      <AdminPageHeader
        eyebrow="Customers"
        title="Inquiries"
        description="Questions sent from the customer website — product availability, wholesale quotes and general support. Filter by Wholesale to review bulk requests, open an inquiry to read the full message, save private internal notes and update its status."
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

      {/* Quick stats */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map((item) => (
          <div key={item.label} className={`${CARD} px-4 py-3.5`}>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
              {item.label}
            </p>
            <p
              className={`mt-1 text-[22px] font-extrabold leading-none tracking-[-0.03em] ${item.tone}`}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {summaryError && (
        <Notice tone="error" className="mb-4">
          Inquiry counts could not be loaded:{" "}
          {summaryError.message || "Please try again."}{" "}
          <button
            type="button"
            onClick={() => setSummaryTick((value) => value + 1)}
            className="font-extrabold underline underline-offset-2"
          >
            Retry
          </button>
        </Notice>
      )}

      {/* Toolbar */}
      <section className={`${CARD} mb-4 p-4`} aria-label="Inquiry filters">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <AdminSearchInput
            id="inquiry-search"
            value={filters.query}
            onChange={(value) => updateFilter("query", value)}
            placeholder="Search name, business, email, phone, subject…"
            ariaLabel="Search inquiries"
            className="w-full lg:max-w-sm"
          />
          <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-4">
            <AdminSelect
              ariaLabel="Filter by inquiry type"
              value={filters.type}
              onChange={(value) => updateFilter("type", value)}
              options={[
                { value: "all", label: "All types" },
                ...INQUIRY_TYPE_OPTIONS,
              ]}
            />
            <AdminSelect
              ariaLabel="Filter by inquiry status"
              value={filters.status}
              onChange={(value) => updateFilter("status", value)}
              options={[
                { value: "all", label: "All statuses" },
                ...INQUIRY_STATUS_OPTIONS,
              ]}
            />
            <AdminSelect
              ariaLabel="Filter by read state"
              value={filters.read}
              onChange={(value) => updateFilter("read", value)}
              options={[
                { value: "all", label: "Read & unread" },
                { value: "unread", label: "Unread only" },
                { value: "read", label: "Read only" },
              ]}
            />
            <AdminSelect
              ariaLabel="Sort inquiries"
              value={filters.sort}
              onChange={(value) => updateFilter("sort", value)}
              options={[
                { value: "newest", label: "Sort: Newest first" },
                { value: "oldest", label: "Sort: Oldest first" },
              ]}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-[11.5px] font-medium text-ink-500" role="status">
            {listLoading ? (
              "Loading inquiries…"
            ) : (
              <>
                Showing{" "}
                <span className="font-extrabold text-ink">
                  {total === 0 ? 0 : startIndex + 1}–
                  {Math.min(startIndex + INQUIRIES_PER_PAGE, total)}
                </span>{" "}
                of <span className="font-extrabold text-ink">{total}</span>{" "}
                inquir{total === 1 ? "y" : "ies"}
              </>
            )}
          </p>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-ink-600 transition-colors hover:border-brand/30 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              Reset filters ({activeFilterCount})
            </button>
          )}
        </div>
      </section>

      {listLoading ? (
        <AdminLoadingBlock label="Loading inquiries" rows={6} />
      ) : listError ? (
        <AdminErrorPanel
          title="Couldn't load inquiries"
          message={listError.message}
          isServerUnavailable={Boolean(listError.isServerUnavailable)}
          onRetry={() => setListTick((value) => value + 1)}
        />
      ) : items.length === 0 ? (
        <div className={CARD}>
          <EmptyState
            icon={MessageSquareText}
            title={
              hasFilters
                ? "No inquiries match your filters"
                : "No inquiries yet"
            }
            description={
              hasFilters
                ? "Try a different search term or reset the filters to see every inquiry."
                : "When customers contact the store from the website, their messages will appear here."
            }
            headingLevel="h2"
            headingClassName="text-[15px]"
            action={
              hasFilters ? (
                <Button
                  variant="outline"
                  shape="rounded"
                  size="sm"
                  onClick={resetFilters}
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Clear all filters
                </Button>
              ) : (
                <Button to="/" variant="blue" shape="rounded" size="sm">
                  View storefront
                </Button>
              )
            }
            className="border-0 bg-transparent"
          />
        </div>
      ) : (
        <>
          <p className="mb-2 text-[11px] text-ink-400 lg:hidden">
            Swipe the table sideways to see every column.
          </p>
          <TableWrap minWidthClass="min-w-[1040px]">
            <thead>
              <tr>
                <Th>Customer</Th>
                <Th>Phone</Th>
                <Th>Type</Th>
                <Th>Related Product</Th>
                <Th>Received</Th>
                <Th>Status</Th>
                <Th>Read</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child_td]:border-b-0">
              {items.map((inquiry) => {
                const readBusy = readPendingId === inquiry.id;
                return (
                  <tr
                    key={inquiry.id}
                    className={`transition-colors hover:bg-surface/60 ${
                      inquiry.read ? "" : "bg-brand/[0.025]"
                    }`}
                  >
                    <Td>
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-1.5 size-2 shrink-0 rounded-full ${
                            inquiry.read ? "bg-transparent" : "bg-brand"
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 max-w-[230px]">
                          <Link
                            to={`/admin/inquiries/${inquiry.id}`}
                            className={`block truncate text-[12.5px] transition-colors hover:text-brand ${
                              inquiry.read
                                ? "font-bold text-ink"
                                : "font-extrabold text-ink"
                            }`}
                          >
                            {inquiry.name}
                          </Link>
                          <p className="mt-0.5 truncate text-[11px] text-ink-500">
                            {inquiry.email}
                          </p>
                          {inquiry.businessName && (
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-violet-dark">
                              {inquiry.businessName}
                              {inquiry.contactPerson
                                ? ` · ${inquiry.contactPerson}`
                                : ""}
                            </p>
                          )}
                          <p className="mt-0.5 truncate text-[11px] text-ink-400">
                            {inquiry.subject}
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap">{inquiry.phone}</Td>
                    <Td>
                      <StatusBadge kind="type" value={inquiry.type} />
                    </Td>
                    <Td>
                      <span className="block max-w-[170px] truncate">
                        {inquiry.productOfInterest ||
                          inquiry.productName || (
                            <span className="text-ink-400">—</span>
                          )}
                      </span>
                      {inquiry.estimatedQuantity ? (
                        <span className="mt-1 inline-flex rounded-full bg-violet/10 px-2 py-0.5 text-[10px] font-extrabold text-violet-dark">
                          Est. qty: {inquiry.estimatedQuantity}
                        </span>
                      ) : null}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span className="block font-semibold text-ink-700">
                        {formatDate(inquiry.createdAt)}
                      </span>
                      <span className="block text-[10.5px] text-ink-400">
                        {formatDateTime(inquiry.createdAt)
                          .split(", ")
                          .slice(-1)[0]}
                      </span>
                    </Td>
                    <Td>
                      <StatusBadge kind="inquiry" value={inquiry.status} />
                    </Td>
                    <Td>
                      <StatusBadge
                        kind="read"
                        value={inquiry.read ? "read" : "unread"}
                      />
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleRead(inquiry)}
                          disabled={Boolean(readPendingId)}
                          aria-label={`Mark as ${
                            inquiry.read ? "unread" : "read"
                          }: ${inquiry.subject}`}
                          title={
                            inquiry.read ? "Mark as unread" : "Mark as read"
                          }
                          className={`grid size-8 place-items-center rounded-lg border bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-55 ${
                            inquiry.read
                              ? "border-line text-ink-600 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600"
                              : "border-brand/25 text-brand hover:bg-brand-light"
                          }`}
                        >
                          {readBusy ? (
                            <Loader2
                              className="size-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : inquiry.read ? (
                            <Mail className="size-3.5" aria-hidden="true" />
                          ) : (
                            <MailOpen className="size-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <Link
                          to={`/admin/inquiries/${inquiry.id}`}
                          aria-label={`View inquiry from ${inquiry.name}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[11.5px] font-bold text-ink-700 transition-colors hover:border-brand/35 hover:bg-brand-light hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          View
                        </Link>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        </>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        className="mt-6"
      />
    </>
  );
}
