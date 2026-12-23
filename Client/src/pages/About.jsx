import { Link } from "react-router-dom";
import {
  BadgeCheck,
  HandCoins,
  Headset,
  ShieldCheck,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Button from "../components/common/Button";
import ConditionBadge from "../components/common/ConditionBadge";
import PageHeader from "../components/common/PageHeader";
import SectionHeading from "../components/common/SectionHeading";
import usePageMeta from "../hooks/usePageMeta";
import { useSiteSettings } from "../context/SiteSettingsContext";
import { buildWhatsAppUrl } from "../utils/format";

const VALUES = [
  {
    icon: ShieldCheck,
    title: "Genuine Products",
    description:
      "Every laptop and accessory is sourced through trusted channels and checked before it reaches you.",
  },
  {
    icon: BadgeCheck,
    title: "Honest Advice",
    description:
      "We recommend what fits your budget and your work — even when that means a simpler, cheaper option.",
  },
  {
    icon: HandCoins,
    title: "Retail & Wholesale",
    description:
      "Single units or bulk orders for offices, campuses and resellers. Wholesale pricing is available on request.",
  },
  {
    icon: Headset,
    title: "After-Sales Support",
    description:
      "Help with setup, warranty guidance and upgrades from a team that actually knows the products.",
  },
];

const CONDITIONS = [
  {
    condition: "new",
    title: "Brand New",
    description:
      "Factory-sealed units with official manufacturer warranty. The best choice if you want the latest model and maximum peace of mind.",
    note: "Official warranty included",
  },
  {
    condition: "used",
    title: "Pre-Owned",
    description:
      "Genuinely used laptops, inspected, cleaned and tested by our team. Great value for students and everyday work.",
    note: "7-day checking warranty",
  },
  {
    condition: "refurbished",
    title: "Refurbished",
    description:
      "Professionally restored laptops with renewed components where needed — a smart balance of price and performance.",
    note: "Shop warranty included",
  },
];

const STATS = [
  { value: "20+", label: "Products in catalogue" },
  { value: "6", label: "Laptop categories" },
  { value: "100%", label: "Genuine products" },
];

/**
 * About page — brand story, values, condition guide and a closing CTA.
 */
export default function About() {
  const { business } = useSiteSettings();
  usePageMeta({
    title: "About Us",
    description: `Learn about ${business.name} in ${business.city} — quality laptops and accessories from HP, Dell, Lenovo, Toshiba and other leading brands, with honest advice and friendly service.`,
    path: "/about",
  });

  return (
    <>
      <PageHeader
        eyebrow={`About ${business.name}`}
        title="Lahore's Trusted Destination for Quality Laptops"
        description={`${business.name} helps you find affordable laptops and practical technology solutions for work, education and everyday needs — with honest advice, clear condition labels and prices you can trust.`}
        breadcrumb={[{ label: "About" }]}
      />

      {/* Story */}
      <section className="container-x py-10 sm:py-12">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12">
          <div className="relative mx-auto w-full max-w-[540px] pb-8 pr-6 sm:pb-10 sm:pr-10">
            <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
              <img
                src="/images/categories/business.jpg"
                alt="A modern laptop set up for work at a desk"
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>

            <div className="absolute right-0 top-5 hidden w-[46%] overflow-hidden rounded-2xl border-4 border-white bg-surface shadow-card sm:block">
              <img
                src="/images/categories/thin-light.jpg"
                alt="A slim, lightweight laptop ready to travel"
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>

            <div className="absolute bottom-2 left-3 rounded-2xl border border-white/70 bg-white/95 px-4 py-3 shadow-card backdrop-blur sm:bottom-3 sm:left-5">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand">
                Based in
              </p>
              <p className="mt-0.5 text-[15px] font-extrabold tracking-[-0.01em] text-ink">
                Lahore, Pakistan
              </p>
            </div>
          </div>

          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand sm:text-[11px]">
              Who We Are
            </p>
            <h2 className="mt-2.5 text-[27px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[32px] lg:text-[34px]">
              Helping you choose the right laptop — not just any laptop.
            </h2>
            <p className="mt-4 text-[13.5px] leading-relaxed text-ink-600 sm:text-[14px]">
              {String(business.description || "")
                .split("\n")
                .filter(Boolean)
                .map((paragraph, index) => (
                  <span key={index}>
                    {index > 0 && (
                      <>
                        <br />
                        <br />
                      </>
                    )}
                    {paragraph}
                  </span>
                ))}
            </p>
            <p className="mt-3.5 text-[13.5px] leading-relaxed text-ink-600 sm:text-[14px]">
              {business.name} is owned by {business.ownerName || "Javed Khan"}
              , based inside Madni Photocopy and Printing Center at{" "}
              {business.addressLine1}, {business.addressLine2}. Whether you need
              one laptop for university or a bulk order for your office, we
              focus on honest advice, transparent condition and pricing, and
              support that continues after your purchase.
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5">
              {STATS.map((stat) => (
                <div key={stat.label}>
                  <p className="text-[24px] font-extrabold leading-none tracking-[-0.03em] text-ink sm:text-[28px]">
                    {stat.value}
                  </p>
                  <p className="mt-1.5 text-[10.5px] font-medium leading-snug text-ink-500 sm:text-[11px]">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Button to="/laptops" size="lg">
                Browse Laptops
              </Button>
              <Button to="/contact" variant="outline" size="lg">
                Visit Our Store
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="border-y border-line bg-surface">
        <div className="container-x py-11 sm:py-13">
          <SectionHeading
            eyebrow={`Why ${business.name}`}
            title="More Than Just a Laptop Shop"
            description="We want buying a laptop to feel simple, transparent and well supported — from your first question to years after the purchase."
            align="center"
          />

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((value) => {
              const Icon = value.icon;
              return (
                <article
                  key={value.title}
                  className="rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-brand/20 hover:shadow-card"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-brand-light text-brand">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-[14px] font-extrabold tracking-[-0.01em] text-ink">
                    {value.title}
                  </h3>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-ink-600">
                    {value.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Condition guide */}
      <section className="container-x py-11 sm:py-13">
        <SectionHeading
          eyebrow="Shop With Confidence"
          title="New, Used & Refurbished — Explained"
          description="Every product is clearly labelled with its condition, so you always know exactly what you're buying."
        />

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {CONDITIONS.map((item) => (
            <article
              key={item.condition}
              className="flex flex-col rounded-2xl border border-line bg-white p-5 sm:p-6"
            >
              <div>
                <ConditionBadge condition={item.condition} />
              </div>
              <h3 className="mt-3.5 text-[17px] font-extrabold tracking-[-0.015em] text-ink">
                {item.title}
              </h3>
              <p className="mt-2 flex-1 text-[12.5px] leading-relaxed text-ink-600">
                {item.description}
              </p>
              <p className="mt-4 border-t border-line pt-3.5 text-[11.5px] font-bold text-ink-700">
                {item.note}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="container-x pb-14 sm:pb-16">
        <div className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-navy via-[#15233a] to-[#0d1522] px-6 py-9 text-white shadow-hero sm:px-10 sm:py-11">
          <div
            className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-brand/30 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 left-1/4 size-56 rounded-full bg-violet/25 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative grid items-center gap-7 lg:grid-cols-[1fr_auto]">
            <div>
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-[#8fb2ff]">
                Ready When You Are
              </p>
              <h2 className="mt-2.5 max-w-[560px] text-[26px] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-[32px]">
                Let&apos;s Find Your Perfect Laptop
              </h2>
              <p className="mt-3 max-w-[540px] text-[13px] leading-relaxed text-white/65">
                Visit our Lahore store, call us, or send a message with your
                budget and requirements. We&apos;ll suggest the best options —
                and for bulk orders, share a wholesale quote.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 min-[430px]:flex-row lg:flex-col xl:flex-row">
              <a
                href={buildWhatsAppUrl(
                  "Assalam o Alaikum Laptop Zone By JK! I'd like help choosing the right laptop. Could you guide me?",
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-whatsapp-dark px-6 text-[13px] font-bold text-white transition-all duration-200 hover:bg-[#178c43] active:scale-[0.98]"
              >
                <FaWhatsapp className="size-4" aria-hidden="true" />
                Chat on WhatsApp
              </a>
              <Link
                to="/contact"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-[13px] font-bold text-ink transition-all duration-200 hover:bg-hero active:scale-[0.98]"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
