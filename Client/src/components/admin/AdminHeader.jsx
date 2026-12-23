import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, ExternalLink, LogOut, Menu } from "lucide-react";
import useAdminMetaCounts from "../../hooks/useAdminMetaCounts";
import useAuth from "../../hooks/useAuth";
import { getAdminPageMeta, initialsOf } from "../../utils/admin";

/**
 * Sticky admin top bar: mobile menu trigger, current page title, storefront
 * shortcut, live new-inquiry bell, signed-in admin chip and a real logout.
 */
export default function AdminHeader({ onOpenNav }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { admin, logout } = useAuth();
  const { newInquiries: newCount } = useAdminMetaCounts();
  const [signingOut, setSigningOut] = useState(false);

  const meta = getAdminPageMeta(pathname);
  const profile = admin || {};

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
      navigate("/admin/login", { replace: true });
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="flex h-[64px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Open admin navigation"
          className="grid size-10 shrink-0 place-items-center rounded-xl border border-line text-ink-700 transition-colors hover:border-brand/30 hover:text-brand lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <p className="hidden text-[9.5px] font-extrabold uppercase tracking-[0.2em] text-ink-400 sm:block">
            Admin · {meta.section}
          </p>
          <h2 className="truncate text-[14px] font-extrabold tracking-[-0.01em] text-ink sm:mt-0.5">
            {meta.title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            to="/"
            title="View customer website"
            className="hidden h-9 items-center gap-1.5 rounded-[10px] border border-line bg-white px-3 text-[11.5px] font-bold text-ink-700 transition-colors hover:border-brand/30 hover:text-brand md:inline-flex"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            View Store
          </Link>

          <Link
            to="/admin/inquiries"
            aria-label={`Inquiries — ${newCount} new`}
            title={`${newCount} new inquir${newCount === 1 ? "y" : "ies"}`}
            className="relative grid size-10 place-items-center rounded-xl text-ink-600 transition-colors hover:bg-surface hover:text-brand"
          >
            <Bell className="size-[18px]" aria-hidden="true" />
            {newCount > 0 && (
              <span className="absolute right-1.5 top-1.5 grid min-w-[17px] place-items-center rounded-full bg-brand px-1 py-0.5 text-[9px] font-extrabold leading-none text-white ring-2 ring-white">
                {newCount > 99 ? "99+" : newCount}
              </span>
            )}
          </Link>

          <span
            className="mx-1 hidden h-7 w-px bg-line sm:block"
            aria-hidden="true"
          />

          <Link
            to="/admin/settings"
            title="Admin profile"
            className="flex items-center gap-2.5 rounded-xl px-1 py-1 transition-colors hover:bg-surface"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand to-violet text-[11.5px] font-extrabold text-white">
              {initialsOf(profile.name)}
            </span>
            <span className="hidden text-left md:block">
              <span className="block max-w-[130px] truncate text-[12px] font-extrabold leading-tight text-ink">
                {profile.name || "Administrator"}
              </span>
              <span className="block text-[10.5px] font-medium capitalize text-ink-500">
                {profile.role || "admin"}
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="grid size-10 place-items-center rounded-xl text-ink-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:pointer-events-none disabled:opacity-50"
          >
            <LogOut className="size-[17px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
