import { ArrowRight, MapPin, Phone, UserRound } from "lucide-react";
import Button from "../common/Button";
import SectionHeading from "../common/SectionHeading";
import { useSiteSettings } from "../../context/SiteSettingsContext";

const SUPPORTED_BRANDS = [
  "HP",
  "Dell",
  "Lenovo",
  "Toshiba",
  "& other leading brands",
];

/**
 * Professional business introduction shown on the homepage: who the business
 * is, where it is located, how to call or find it on Google Maps, and the
 * brands it carries. All details come from the public business settings.
 */
export default function BusinessIntro() {
  const { business } = useSiteSettings();

  return (
    <section
      aria-labelledby="business-intro-heading"
      className="container-x py-11 sm:py-13"
    >
      <div className="grid items-center gap-9 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12">
        <div>
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand sm:text-[11px]">
            Welcome to {business.name}
          </p>
          <h2
            id="business-intro-heading"
            className="mt-2.5 text-[27px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[32px] lg:text-[34px]"
          >
            Your trusted destination for quality laptops in Lahore.
          </h2>

          <div className="mt-4 space-y-3.5 text-[13.5px] leading-relaxed text-ink-600 sm:text-[14px]">
            {String(business.description || "")
              .split("\n")
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
          </div>

          <ul className="mt-6 space-y-2.5 text-[12.5px] text-ink-700">
            <li className="flex items-start gap-2.5">
              <UserRound
                className="mt-0.5 size-4 shrink-0 text-brand"
                aria-hidden="true"
              />
              <span>
                Owned by{" "}
                <span className="font-extrabold text-ink">
                  {business.ownerName}
                </span>
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin
                className="mt-0.5 size-4 shrink-0 text-brand"
                aria-hidden="true"
              />
              <span>
                Located inside{" "}
                <span className="font-extrabold text-ink">
                  Madni Photocopy and Printing Center
                </span>{" "}
                — {business.address.join(", ")}
              </span>
            </li>
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={business.phoneHref}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-whatsapp-dark px-5 text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-[#178c43] active:scale-[0.98]"
            >
              <Phone className="size-4" aria-hidden="true" />
              Call {business.phoneDisplay}
            </a>
            <a
              href={business.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-[12.5px] font-bold text-ink ring-1 ring-ink/5 transition-all duration-200 hover:border-brand/30 hover:text-brand active:scale-[0.98]"
            >
              <MapPin className="size-4 text-brand" aria-hidden="true" />
              Open in Google Maps
            </a>
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
          <SectionHeading
            eyebrow="Brands We Carry"
            title="Quality Brands, Affordable Prices"
            description="A wide selection of laptops and accessories from the brands you trust."
            align="left"
          />
          <ul className="mt-5 flex flex-wrap gap-2.5">
            {SUPPORTED_BRANDS.map((brand, index) => (
              <li
                key={brand}
                className={`rounded-full px-4 py-2 text-[12px] font-extrabold tracking-[-0.01em] ${
                  index === SUPPORTED_BRANDS.length - 1
                    ? "bg-surface text-ink-600"
                    : "bg-brand-light text-brand"
                }`}
              >
                {brand}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[12.5px] leading-relaxed text-ink-600">
            We help customers find affordable laptops and practical technology
            solutions for work, education and everyday needs — with honest
            pricing and friendly, expert support.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button to="/laptops" size="md">
              Browse Laptops
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <Button to="/contact" variant="outline" size="md">
              Contact Us
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
