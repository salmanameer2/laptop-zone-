import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronDown,
  Clock,
  ExternalLink,
  HandCoins,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Button from "../components/common/Button";
import InquiryForm from "../components/common/InquiryForm";
import PageHeader from "../components/common/PageHeader";
import SectionHeading from "../components/common/SectionHeading";
import usePageMeta from "../hooks/usePageMeta";
import { useSiteSettings } from "../context/SiteSettingsContext";
import {
  buildWhatsAppUrl,
  wholesaleWhatsAppUrl,
  WHATSAPP_MESSAGES,
} from "../utils/format";

const FAQS = [
  {
    question: "Do you deliver outside Lahore?",
    answer:
      "Yes. Free delivery is available across Lahore, and we can arrange delivery to other cities in Pakistan through trusted courier services. Courier charges and delivery time depend on your location — message us on WhatsApp to confirm.",
  },
  {
    question: "Are used and refurbished laptops reliable?",
    answer:
      "Every pre-owned and refurbished laptop is inspected, cleaned and tested by our team before it is listed. The condition is clearly labelled on each product, and used or refurbished units include a checking or shop warranty as noted in the specifications.",
  },
  {
    question: "How do I get wholesale pricing?",
    answer:
      "Wholesale pricing is available for bulk laptop and accessory orders and is shared privately on request. Tap any “Wholesale Inquiry” button or send us a message with the models and quantities you need for a custom quote.",
  },
  {
    question: "How can I confirm stock or place an order?",
    answer:
      "Tap “Inquire Now” on any product to chat with us on WhatsApp, or use the form on this page. We'll confirm availability, share payment options and arrange delivery or store pickup.",
  },
];

/**
 * Contact page — contact cards, inquiry form, store card, wholesale CTA
 * and FAQs. All details come from BUSINESS in utils/constants.js so the
 * placeholder contact info can be swapped in one place later.
 */
export default function Contact() {
  const { business } = useSiteSettings();
  usePageMeta({
    title: "Contact Us",
    description: `Contact ${business.name} in ${business.city} — visit the store, call or WhatsApp ${business.phoneDisplay}, or send a general or wholesale inquiry online.`,
    path: "/contact",
  });
  const [inquiryMode, setInquiryMode] = useState("General");

  const contactCards = [
    {
      icon: MapPin,
      label: "Visit Our Store",
      lines: business.address,
      link: {
        label: "Open in Google Maps",
        href: business.mapUrl,
        external: true,
      },
    },
    {
      icon: Phone,
      label: "Call or WhatsApp",
      lines: [business.phoneDisplay],
      sub: "During store hours",
      links: [
        {
          label: "Call Now",
          href: business.phoneHref,
        },
        {
          label: "Chat on WhatsApp",
          href: buildWhatsAppUrl(WHATSAPP_MESSAGES.general),
          external: true,
        },
      ],
    },
    {
      icon: Mail,
      label: "Email Us",
      lines: [business.email],
      sub: "We usually reply within one business day",
      link: { label: "Send an email", href: `mailto:${business.email}` },
    },
    {
      icon: Clock,
      label: "Store Hours",
      lines: business.hours.map((slot) => `${slot.days}: ${slot.time}`),
      sub: "Hours might differ on public holidays and special occasions.",
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Get in Touch"
        title={`Contact ${business.name}`}
        description={`Questions about a laptop, an order or wholesale pricing? Visit our store in ${business.city}, call us, or send a message — we're happy to help you find the right option.`}
        breadcrumb={[{ label: "Contact" }]}
      />

      {/* Contact cards */}
      <section className="container-x py-8 sm:py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {contactCards.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.label}
                className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-brand-light text-brand">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <h2 className="mt-3.5 text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-ink-400">
                  {card.label}
                </h2>
                <div className="mt-1.5 flex-1">
                  {card.lines.map((line, index) => (
                    <p
                      key={line}
                      className={
                        index === 0
                          ? "break-words text-[13px] font-extrabold leading-snug text-ink"
                          : "mt-0.5 break-words text-[12.5px] font-medium leading-snug text-ink-600"
                      }
                    >
                      {line}
                    </p>
                  ))}
                  {card.sub && (
                    <p className="mt-1.5 text-[11px] leading-snug text-ink-500">
                      {card.sub}
                    </p>
                  )}
                </div>
                {(card.links || (card.link ? [card.link] : [])).map(
                  (link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      {...(link.external
                        ? { target: "_blank", rel: "noreferrer" }
                        : {})}
                      className="mt-3.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-brand transition-colors hover:text-brand-dark"
                    >
                      {link.label}
                      {link.external && (
                        <ExternalLink
                          className="size-3"
                          aria-hidden="true"
                        />
                      )}
                    </a>
                  ),
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Form + store info */}
      <section className="container-x pb-11 sm:pb-12">
        <div className="grid items-start gap-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8">
          <div className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand">
              Send a Message
            </p>
            <h2 className="mt-2 text-[24px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[28px]">
              How Can We Help?
            </h2>
            <p className="mt-2.5 text-[13px] leading-relaxed text-ink-600">
              Share your budget, the model you&apos;re looking for, or your
              bulk requirement and we&apos;ll get back to you with honest
              options.
            </p>
            <div
              role="group"
              aria-label="Inquiry type"
              className="mt-4 inline-flex rounded-full border border-line bg-surface p-1"
            >
              {[
                { value: "General", label: "General Inquiry" },
                { value: "Wholesale", label: "Wholesale Inquiry" },
              ].map((option) => {
                const active = inquiryMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInquiryMode(option.value)}
                    className={`h-9 rounded-full px-4 text-[11.5px] font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 ${
                      active
                        ? "bg-dark text-white shadow-[0_8px_18px_-10px_rgba(13,21,34,0.8)]"
                        : "text-ink-600 hover:text-brand"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-5">
              <InquiryForm key={inquiryMode} inquiryType={inquiryMode} />
            </div>
          </div>

          <div className="flex flex-col gap-5">
            {/* Stylised store card */}
            <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
              <div className="relative h-44 overflow-hidden bg-[#e8eef8]">
                <div
                  className="absolute inset-0 opacity-70"
                  style={{
                    backgroundImage:
                      "linear-gradient(#cfdcf0 1px, transparent 1px), linear-gradient(90deg, #cfdcf0 1px, transparent 1px)",
                    backgroundSize: "28px 28px",
                  }}
                  aria-hidden="true"
                />
                <div
                  className="absolute -left-10 top-9 h-3 w-[140%] -rotate-12 rounded-full bg-white/90 shadow-[0_0_0_1px_rgba(203,216,236,0.7)]"
                  aria-hidden="true"
                />
                <div
                  className="absolute -top-6 left-1/3 h-[150%] w-3 rotate-[18deg] rounded-full bg-white/90 shadow-[0_0_0_1px_rgba(203,216,236,0.7)]"
                  aria-hidden="true"
                />
                <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold text-ink-600 shadow-soft backdrop-blur">
                  {[business.city, business.country].filter(Boolean).join(" · ")}
                </span>
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                  <span className="relative grid size-12 place-items-center rounded-full bg-brand text-white shadow-[0_12px_24px_-8px_rgba(29,91,240,0.8)] ring-4 ring-white">
                    <span
                      className="animate-ping-slow absolute inset-0 -z-10 rounded-full bg-brand/50"
                      aria-hidden="true"
                    />
                    <MapPin className="size-5" aria-hidden="true" />
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <h3 className="text-[15px] font-extrabold tracking-[-0.01em] text-ink">
                  {business.name} — {business.city} Store
                </h3>
                {business.ownerName && (
                  <p className="mt-1 text-[11px] font-bold text-ink-700">
                    Owner: {business.ownerName}
                  </p>
                )}
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-600">
                  {business.address.join(", ")}
                </p>
                <p className="mt-1 text-[10.5px] text-ink-400">
                  Illustrative map — open in Google Maps for live directions.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <Button href={business.mapUrl} external size="md">
                    Get Directions
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Button>
                  <Button href={business.phoneHref} variant="outline" size="md">
                    <Phone className="size-3.5" aria-hidden="true" />
                    Call Store
                  </Button>
                </div>
              </div>
            </div>

            {/* Wholesale card */}
            <div className="rounded-3xl border border-line bg-linear-to-br from-hero via-white to-white p-5 sm:p-6">
              <span className="grid size-10 place-items-center rounded-xl bg-white text-brand shadow-soft">
                <HandCoins className="size-[18px]" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 text-[17px] font-extrabold tracking-[-0.015em] text-ink">
                Wholesale &amp; Bulk Orders
              </h3>
              <p className="mt-2 text-[12.5px] leading-relaxed text-ink-600">
                Buying laptops or accessories in quantity for your office,
                campus or reseller business? Send us your list and we&apos;ll
                prepare a custom quote.
              </p>
              <a
                href={wholesaleWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-whatsapp-dark px-5 text-[12.5px] font-bold text-white shadow-[0_12px_26px_-14px_rgba(29,168,81,0.9)] transition-all duration-200 hover:bg-[#178c43] active:scale-[0.98] sm:w-auto"
              >
                <FaWhatsapp className="size-4" aria-hidden="true" />
                Request a Wholesale Quote
              </a>
              <p className="mt-2.5 text-[10.5px] text-ink-500">
                Wholesale prices are shared privately on request.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="border-t border-line bg-surface">
        <div className="container-x py-11 sm:py-13">
          <SectionHeading
            eyebrow="Good to Know"
            title="Frequently Asked Questions"
            description="Quick answers to the questions we hear most. Still unsure? Message us on WhatsApp or send the form above — we're always happy to help."
            align="center"
          />

          <div className="mx-auto mt-6 max-w-3xl space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-2xl border border-line bg-white px-5 py-4 transition-shadow open:shadow-soft"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13.5px] font-extrabold leading-snug tracking-[-0.01em] text-ink [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface text-ink-500 transition-colors group-open:bg-brand-light group-open:text-brand">
                    <ChevronDown
                      className="size-4 transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </span>
                </summary>
                <p className="mt-3 pr-8 text-[12.5px] leading-relaxed text-ink-600">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>

          <p className="mt-6 text-center text-[12px] text-ink-500">
            Prefer browsing first?{" "}
            <Link
              to="/laptops"
              className="font-bold text-brand transition-colors hover:text-brand-dark"
            >
              Explore our laptops
            </Link>{" "}
            or{" "}
            <Link
              to="/products"
              className="font-bold text-brand transition-colors hover:text-brand-dark"
            >
              view all products
            </Link>
            .
          </p>
        </div>
      </section>
    </>
  );
}
