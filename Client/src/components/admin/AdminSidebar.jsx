import { Link, NavLink } from "react-router-dom";
import {
  Boxes,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Settings,
  X,
} from "lucide-react";
import Logo from "../common/Logo";
import useAdminMetaCounts from "../../hooks/useAdminMetaCounts";

const SECTIONS = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { label: "Products", to: "/admin/products", icon: Package },
      { label: "Categories", to: "/admin/categories", icon: FolderTree },
      {
        label: "Inventory",
        to: "/admin/inventory",
        icon: Boxes,
        badge: "stock",
      },
    ],
  },
  {
    label: "Customers",
    items: [
      {
        label: "Inquiries",
        to: "/admin/inquiries",
        icon: MessageSquareText,
        badge: "inquiries",
      },
    ],
  },
  {
    label: "System",
    items: [{ label: "Settings", to: "/admin/settings", icon: Settings }],
  },
];

/**
 * Dark navy admin sidebar used on desktop (sticky) and inside the mobile
 * slide-in drawer. Stock and inquiry badges reflect live API counts.
 */
export default function AdminSidebar({ onNavigate, onClose }) {
  const { stockAlerts, newInquiries } = useAdminMetaCounts();

  const badgeCount = (key) => {
    if (key === "stock") return stockAlerts;
    if (key === "inquiries") return newInquiries;
    return 0;
  };

  return (
    <aside className="flex h-full w-[264px] flex-col bg-linear-to-b from-navy via-[#111c2e] to-[#0b1424] text-white">
      {/* Brand */}
      <div className="flex h-[68px] shrink-0 items-center justify-between gap-2 border-b border-white/10 px-5">
        <Logo to="/admin" inverse compact onClick={onNavigate} />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="grid size-8 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Admin navigation"
        className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-5"
      >
        {SECTIONS.map((section) => (
          <div key={section.label} className="mb-6 last:mb-0">
            <p className="px-3 pb-2 text-[9.5px] font-extrabold uppercase tracking-[0.22em] text-white/35">
              {section.label}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const count = badgeCount(item.badge);
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                          isActive
                            ? "bg-white/10 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                            : "text-white/65 hover:bg-white/5 hover:text-white"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={`size-[17px] shrink-0 transition-colors ${
                              isActive
                                ? "text-[#8fb2ff]"
                                : "text-white/45 group-hover:text-white/75"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="flex-1">{item.label}</span>
                          {count > 0 && (
                            <span
                              className={`grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                                item.badge === "stock"
                                  ? "bg-amber-400/20 text-amber-200"
                                  : "bg-brand text-white"
                              }`}
                            >
                              {count > 99 ? "99+" : count}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Storefront shortcut */}
      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="rounded-xl bg-white/5 p-3.5 ring-1 ring-white/10">
          <p className="flex items-center gap-2 text-[11px] font-bold text-emerald-300">
            <span
              className="size-1.5 rounded-full bg-emerald-400"
              aria-hidden="true"
            />
            Store online
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">
            Changes are saved to the live store and reflected on the customer
            website.
          </p>
          <Link
            to="/"
            className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#8fb2ff] transition-colors hover:text-white"
          >
            View storefront
            <ExternalLink className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </aside>
  );
}
