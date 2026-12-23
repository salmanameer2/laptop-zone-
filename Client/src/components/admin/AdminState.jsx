import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";
import Button from "../common/Button";
import EmptyState from "../common/EmptyState";

const CARD =
  "rounded-2xl border border-line bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)]";

/**
 * Skeleton block shown inside an admin card while the first API response is
 * loading. Uses the same surface colours as the rest of the admin shell.
 */
export function AdminLoadingBlock({ label = "Loading…", rows = 5 }) {
  return (
    <div
      className={`${CARD} p-5`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      <div className="animate-pulse space-y-3.5">
        <div className="h-9 w-full rounded-xl bg-surface" />
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <div className="size-10 shrink-0 rounded-[10px] bg-surface" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-3 w-2/5 rounded-full bg-surface" />
              <div className="h-2.5 w-1/4 rounded-full bg-surface" />
            </div>
            <div className="hidden h-3 w-20 rounded-full bg-surface sm:block" />
            <div className="h-7 w-16 rounded-lg bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Error panel with a retry action. Distinguishes server-unavailable errors
 * from ordinary failures and keeps the approved card/empty-state styling.
 */
export function AdminErrorPanel({
  title = "Couldn't load this data",
  message,
  onRetry,
  isServerUnavailable = false,
  className = "",
}) {
  const heading = isServerUnavailable
    ? "Server is unavailable"
    : title;
  const description = isServerUnavailable
    ? message ||
      "We couldn't reach the Laptop Zone API. Check that the backend is running and try again."
    : message || "Something went wrong while loading data. Please try again.";

  return (
    <div className={`${CARD} p-3 ${className}`}>
      <EmptyState
        icon={isServerUnavailable ? WifiOff : AlertTriangle}
        title={heading}
        description={description}
        headingLevel="h2"
        headingClassName="text-[15px]"
        action={
          onRetry ? (
            <Button
              type="button"
              variant="blue"
              shape="rounded"
              size="sm"
              onClick={onRetry}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Try again
            </Button>
          ) : null
        }
        className="border-0 bg-transparent"
      />
    </div>
  );
}
