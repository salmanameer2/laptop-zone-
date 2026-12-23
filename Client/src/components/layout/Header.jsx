import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Menu, Search } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Logo from "../common/Logo";
import SearchOverlay from "./SearchOverlay";
import MobileMenu from "./MobileMenu";
import { NAV_LINKS } from "../../utils/constants";
import { buildWhatsAppUrl, WHATSAPP_MESSAGES } from "../../utils/format";
import { useSiteSettings } from "../../context/SiteSettingsContext";

/**
 * Sticky white header with brand logo, primary navigation, search, WhatsApp
 * shortcut, "Shop Now" pill and the mobile drawer trigger.
 */
export default function Header() {
  const { business } = useSiteSettings();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Overlays close themselves from their own links/buttons before navigating,
  // so no route-change effect is needed here.
  function openSearch() {
    setMenuOpen(false);
    setSearchOpen(true);
  }

  function openMenu() {
    setSearchOpen(false);
    setMenuOpen(true);
  }

  function isLinkActive(to) {
    const pathname = location.pathname;

    // Product detail pages are under /products, so keep "All Products"
    // highlighted without fetching the product just for navigation state.
    if (pathname.startsWith("/products/")) {
      return to === "/products" || to === "/laptops";
    }

    if (to === "/") return pathname === "/";
    return pathname === to || pathname.startsWith(`${to}/`);
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line/80 bg-white/95 backdrop-blur-md">
        <div className="container-x flex h-[68px] items-center justify-between gap-3 lg:h-[76px]">
          <Logo />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 lg:flex xl:gap-8"
          >
            {NAV_LINKS.map((link) => {
              const active = isLinkActive(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-sm py-2 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-4 ${
                    active
                      ? "text-brand"
                      : "text-ink-700 hover:text-brand"
                  }`}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 left-1/2 h-[2px] -translate-x-1/2 rounded-full bg-brand transition-all duration-200 ${
                      active ? "w-4 opacity-100" : "w-0 opacity-0"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search products"
              className="icon-btn"
            >
              <Search className="size-[19px]" aria-hidden="true" />
            </button>

            <a
              href={buildWhatsAppUrl(WHATSAPP_MESSAGES.general)}
              target="_blank"
              rel="noreferrer"
              aria-label={`Chat with ${business.name} on WhatsApp`}
              title="Chat on WhatsApp"
              className="icon-btn hidden text-whatsapp-dark hover:bg-emerald-50 hover:text-whatsapp-dark sm:inline-flex"
            >
              <FaWhatsapp className="size-[21px]" aria-hidden="true" />
            </a>

            <Link
              to="/laptops"
              className="ml-1 hidden h-10 items-center gap-1.5 rounded-full bg-dark px-5 text-[12.5px] font-bold text-white shadow-[0_10px_24px_-12px_rgba(13,21,34,0.7)] transition-all duration-200 hover:bg-navy active:scale-[0.98] sm:inline-flex"
            >
              Shop Now
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={openMenu}
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              className="icon-btn ml-0.5 lg:hidden"
            >
              <Menu className="size-[22px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <SearchOverlay open={searchOpen} onClose={closeSearch} />
      <MobileMenu open={menuOpen} onClose={closeMenu} />
    </>
  );
}
