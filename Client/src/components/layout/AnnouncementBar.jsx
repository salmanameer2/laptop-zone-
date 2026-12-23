import { Link } from "react-router-dom";
import {
  ArrowRight,
  HelpCircle,
  MapPin,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { buildWhatsAppUrl, WHATSAPP_MESSAGES } from "../../utils/format";
import { useSiteSettings } from "../../context/SiteSettingsContext";

/**
 * Slim dark strip above the header — adapted from the reference's top bar.
 */
export default function AnnouncementBar() {
  // Subscribing ensures the WhatsApp link refreshes once settings load.
  useSiteSettings();
  return (
    <div className="bg-navy text-white">
      <div className="container-x flex h-9 items-center justify-between gap-3 text-[11px]">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles
            className="size-3.5 shrink-0 text-gold"
            aria-hidden="true"
          />
          <span className="truncate font-medium text-white/80">
            <span className="sm:hidden">Wholesale orders welcome</span>
            <span className="hidden sm:inline">
              Wholesale &amp; bulk orders welcome across Pakistan
            </span>
          </span>
          <Link
            to="/contact"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-ink transition-colors hover:bg-hero"
          >
            Get a Quote
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>

        <div className="hidden shrink-0 items-center gap-5 text-[10.5px] font-medium text-white/75 md:flex">
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-white"
          >
            <MapPin className="size-3.5" aria-hidden="true" />
            Store Locator
          </Link>
          <a
            href={buildWhatsAppUrl(WHATSAPP_MESSAGES.general)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-white"
          >
            <MessageCircle className="size-3.5" aria-hidden="true" />
            WhatsApp Us
          </a>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-white"
          >
            <HelpCircle className="size-3.5" aria-hidden="true" />
            Help
          </Link>
        </div>
      </div>
    </div>
  );
}
