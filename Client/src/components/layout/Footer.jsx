import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Clock,
  Heart,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import {
  FaFacebookF,
  FaInstagram,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import Logo from "../common/Logo";
import { NAV_LINKS } from "../../utils/constants";
import { fetchPublicCategories } from "../../services/categoryService";
import { useSiteSettings } from "../../context/SiteSettingsContext";

const SOCIAL_ICONS = {
  Facebook: FaFacebookF,
  Instagram: FaInstagram,
  YouTube: FaYoutube,
  "X (Twitter)": FaXTwitter,
};

const linkClass =
  "inline-flex items-center text-[12.5px] font-medium text-ink-600 transition-colors hover:text-brand";

/**
 * Light footer matching the reference: brand + socials, quick links, popular
 * categories, contact details, script note and a bottom legal bar.
 */
export default function Footer() {
  const { business } = useSiteSettings();
  const year = new Date().getFullYear();
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchPublicCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch(() => {
        if (active) setCategories([]);
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const popularCategories = categories.slice(0, 6);

  return (
    <footer className="border-t border-line bg-white">
      <div className="container-x pb-6 pt-12 sm:pt-14">
        <div className="flex items-start gap-6">
          <div className="grid min-w-0 flex-1 gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-12">
            {/* Brand */}
            <div className="sm:col-span-2 lg:col-span-4">
              <Logo />
              <p className="mt-4 max-w-[270px] text-[12.5px] leading-relaxed text-ink-600">
                {business.footerAbout}
              </p>
              {business.ownerName && (
                <p className="mt-2 text-[11.5px] font-bold text-ink-700">
                  Owner: {business.ownerName}
                </p>
              )}
              <div className="mt-5 flex items-center gap-2">
                {business.socials.map((social) => {
                  const Icon = SOCIAL_ICONS[social.label];
                  if (!Icon) return null;
                  return (
                    <a
                      key={social.label}
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${business.name} on ${social.label}`}
                      className="grid size-9 place-items-center rounded-full border border-line text-ink-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:bg-brand-light hover:text-brand"
                    >
                      <Icon className="size-[15px]" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Quick links */}
            <div className="lg:col-span-2">
              <h2 className="text-[12.5px] font-extrabold tracking-[-0.01em] text-ink">
                Quick Links
              </h2>
              <ul className="mt-4 space-y-2.5">
                {NAV_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className={linkClass}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Categories */}
            <div className="lg:col-span-3">
              <h2 className="text-[12.5px] font-extrabold tracking-[-0.01em] text-ink">
                Popular Categories
              </h2>
              <ul className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2.5 min-[420px]:grid-cols-2 sm:grid-cols-1 lg:grid-cols-2">
                {categoriesLoading &&
                  Array.from({ length: 4 }).map((_, index) => (
                    <li key={index} aria-hidden="true">
                      <span className="block h-3 w-24 animate-pulse rounded-full bg-surface" />
                    </li>
                  ))}
                {!categoriesLoading &&
                  popularCategories.map((category) => (
                    <li key={category.id || category.slug}>
                      <Link
                        to={`/products?category=${encodeURIComponent(category.slug)}`}
                        className={linkClass}
                      >
                        {category.name}
                      </Link>
                    </li>
                  ))}
                {!categoriesLoading && popularCategories.length === 0 && (
                  <li>
                    <Link to="/products" className={linkClass}>
                      All Products
                    </Link>
                  </li>
                )}
                <li>
                  <Link to="/accessories" className={linkClass}>
                    Accessories
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div className="sm:col-span-2 lg:col-span-3">
              <h2 className="text-[12.5px] font-extrabold tracking-[-0.01em] text-ink">
                Contact Us
              </h2>
              <ul className="mt-4 space-y-3 text-[12.5px] leading-relaxed text-ink-600">
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <span>
                    {business.address[0]}
                    {business.address[1] && (
                      <>
                        <br />
                        {business.address[1]}
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Phone
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <a
                    href={business.phoneHref}
                    className="font-semibold text-ink transition-colors hover:text-brand"
                  >
                    {business.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <Mail
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <a
                    href={`mailto:${business.email}`}
                    className="break-all transition-colors hover:text-brand"
                  >
                    {business.email}
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <span>
                    {business.hours.map((slot) => (
                      <span key={slot.days} className="block">
                        {slot.days}:{" "}
                        <span className="font-semibold text-ink-700">
                          {slot.time}
                        </span>
                      </span>
                    ))}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Script note (decorative) */}
          <div
            className="hidden w-32 shrink-0 -rotate-6 select-none flex-col items-center pt-24 text-center xl:flex"
            aria-hidden="true"
          >
            <span className="font-script text-[27px] font-bold leading-[1.05] text-ink-700">
              Good Laptops
              <br />
              Brighter
              <br />
              Futures
            </span>
            <Heart
              className="mt-2 size-5 rotate-6 text-rose-500"
              strokeWidth={1.8}
            />
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-line pt-5 text-center text-[11.5px] text-ink-500 sm:flex-row sm:text-left">
          <div className="text-center sm:text-left">
            <p>
              © {year} {business.name}. All rights reserved.
            </p>
            {business.footerNote && (
              <p className="mt-1 text-[11px] text-ink-400">
                {business.footerNote}
              </p>
            )}
          </div>
          <div className="flex items-center gap-5">
            <Link
              to="/privacy-policy"
              className="font-medium transition-colors hover:text-brand"
            >
              Privacy Policy
            </Link>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <Link
              to="/terms-of-service"
              className="font-medium transition-colors hover:text-brand"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
