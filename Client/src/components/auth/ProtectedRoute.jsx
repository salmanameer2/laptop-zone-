import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import useAuth from "../../hooks/useAuth";

/**
 * Guards every /admin route except /admin/login. While the saved session is
 * being checked with /api/auth/me a small branded loader is shown; guests are
 * redirected to the login page with the originally requested path.
 */
export default function ProtectedRoute() {
  const { isAuthenticated, initializing, sessionMessage } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-surface px-4 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-light text-brand">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </span>
        <p className="text-[13px] font-bold text-ink" role="status">
          Checking your admin session…
        </p>
        <p className="text-[11.5px] text-ink-500">
          Verifying your secure connection to Laptop Zone.
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          reason: sessionMessage || undefined,
        }}
      />
    );
  }

  return <Outlet />;
}
