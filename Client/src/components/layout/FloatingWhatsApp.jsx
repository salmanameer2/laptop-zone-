import { FaWhatsapp } from "react-icons/fa6";
import { buildWhatsAppUrl, WHATSAPP_MESSAGES } from "../../utils/format";
import { useSiteSettings } from "../../context/SiteSettingsContext";

/**
 * Floating WhatsApp button shown on every customer page. The number and
 * message come from the live public business settings (with fallback).
 */
export default function FloatingWhatsApp() {
  const { business } = useSiteSettings();

  return (
    <a
      href={buildWhatsAppUrl(WHATSAPP_MESSAGES.general)}
      target="_blank"
      rel="noreferrer"
      aria-label={`Chat with ${business.name} on WhatsApp`}
      className="group fixed bottom-5 right-4 z-40 inline-flex items-center gap-2.5 sm:bottom-6 sm:right-6"
    >
      <span className="pointer-events-none hidden translate-x-2 items-center rounded-full bg-dark px-3.5 py-2 text-[11.5px] font-semibold text-white opacity-0 shadow-card transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 lg:inline-flex">
        Chat with us on WhatsApp
      </span>
      <span className="relative grid size-[54px] place-items-center rounded-full bg-whatsapp text-white shadow-[0_14px_30px_-10px_rgba(37,211,102,0.85)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
        <span
          className="animate-ping-slow absolute inset-0 rounded-full bg-whatsapp/50"
          aria-hidden="true"
        />
        <FaWhatsapp className="relative size-7" aria-hidden="true" />
      </span>
    </a>
  );
}
