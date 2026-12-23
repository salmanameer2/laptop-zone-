import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import AdminHeader from "./AdminHeader";
import ScrollToTop from "../layout/ScrollToTop";

/**
 * Shell for every protected /admin page. Desktop: sticky sidebar.
 * Mobile/tablet: slide-in drawer. Badge counts in the sidebar and header
 * come from the live API.
 */
export default function AdminLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Lock page scroll while the mobile drawer is open.
  useEffect(() => {
    if (!mobileNavOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileNavOpen]);

  const closeNav = () => setMobileNavOpen(false);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <ScrollToTop />

      <a
        href="#admin-main"
        className="sr-only z-[100] rounded-full bg-dark px-4 py-2 text-sm font-bold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to admin content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop sidebar */}
        <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
          <AdminSidebar />
        </div>

        {/* Mobile drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-[90] lg:hidden">
            <button
              type="button"
              aria-label="Close navigation overlay"
              onClick={closeNav}
              className="absolute inset-0 bg-ink/55 backdrop-blur-sm"
            />
            <div className="animate-slide-in-left absolute inset-y-0 left-0 shadow-hero">
              <AdminSidebar onClose={closeNav} onNavigate={closeNav} />
            </div>
          </div>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminHeader onOpenNav={() => setMobileNavOpen(true)} />

          <main
            id="admin-main"
            className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            <div className="mx-auto w-full max-w-[1400px]">
              <Outlet />
            </div>
          </main>

          <footer className="border-t border-line px-4 py-4 text-center text-[11px] text-ink-400 sm:px-6 lg:px-8">
            Laptop Zone Admin · Live store data
          </footer>
        </div>
      </div>
    </div>
  );
}
