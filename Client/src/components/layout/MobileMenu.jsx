import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  X,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Logo from "../common/Logo";
import { NAV_LINKS } from "../../utils/constants";
import { useSiteSettings } from "../../context/SiteSettingsContext";
import {
  buildWhatsAppUrl,
  wholesaleWhatsAppUrl,
  WHATSAPP_MESSAGES,
} from "../../utils/format";

/**
 * Slide-in navigation drawer for tablets and phones.
 */
export default function MobileMenu({ open, onClose }) {
  const { business } = useSiteSettings();
  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
    >
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="animate-fade-in absolute inset-0 h-full w-full cursor-default bg-ink/55 backdrop-blur-sm"
      />

      <aside className="animate-slide-in-right absolute inset-y-0 right-0 flex w-[88%] max-w-[360px] flex-col bg-white shadow-hero">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <Logo compact onClick={onClose} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="grid size-10 place-items-center rounded-full border border-line text-ink transition-colors hover:bg-surface"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Mobile navigation"
          className="flex-1 overflow-y-auto px-4 py-4"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === "/"}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `group flex items-center justify-between rounded-xl px-4 py-3 text-[15px] font-bold transition-colors ${
                      isActive
                        ? "bg-brand-light text-brand"
                        : "text-ink hover:bg-surface"
                    }`
                  }
                >
                  {link.label}
                  <ArrowRight
                    className="size-4 text-ink-400 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-5 rounded-2xl border border-line bg-surface p-4">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-ink-400">
              Need help choosing?
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-600">
              Message us on WhatsApp for honest advice, stock checks and
              wholesale quotes.
            </p>
            <a
              href={buildWhatsAppUrl(WHATSAPP_MESSAGES.general)}
              target="_blank"
              rel="noreferrer"
              onClick={onClose}
              className="mt-3.5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-whatsapp-dark text-[13px] font-bold text-white transition-colors hover:bg-[#178c43]"
            >
              <FaWhatsapp className="size-4" aria-hidden="true" />
              Chat on WhatsApp
            </a>
          </div>

          <div className="mt-5 space-y-3 px-1 text-[12.5px] text-ink-600">
            <div className="flex items-start gap-2.5">
              <MapPin
                className="mt-0.5 size-4 shrink-0 text-brand"
                aria-hidden="true"
              />
              <span>
                {business.address[0]}
                {business.address[1] ? `, ${business.address[1]}` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="size-4 shrink-0 text-brand" aria-hidden="true" />
              <a
                href={business.phoneHref}
                className="font-semibold text-ink hover:text-brand"
              >
                {business.phoneDisplay}
              </a>
            </div>
            {business.hours[0] && (
              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <span>
                  {business.hours[0].days}: {business.hours[0].time}
                </span>
              </div>
            )}
          </div>
        </nav>

        <div className="grid grid-cols-2 gap-2.5 border-t border-line p-4">
          <Link
            to="/laptops"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-full bg-dark text-[13px] font-bold text-white transition-colors hover:bg-navy"
          >
            Shop Laptops
          </Link>
          <a
            href={wholesaleWhatsAppUrl()}
            target="_blank"
            rel="noreferrer"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-full border border-ink/15 text-[13px] font-bold text-ink transition-colors hover:border-ink/35 hover:bg-surface"
          >
            Wholesale Inquiry
          </a>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
