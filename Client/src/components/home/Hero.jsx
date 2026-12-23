import { Link } from "react-router-dom";
import {
  ArrowRight,
  CreditCard,
  HandCoins,
  Headset,
  Heart,
  ShieldCheck,
  Truck,
} from "lucide-react";
import Button from "../common/Button";
import FeatureStrip from "../common/FeatureStrip";

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: "Free Delivery",
    subtitle: "Across Lahore",
  },
  {
    icon: ShieldCheck,
    title: "100% Genuine",
    subtitle: "Original products",
  },
  {
    icon: CreditCard,
    title: "Easy Installments",
    subtitle: "On selected cards",
  },
  {
    icon: Headset,
    title: "Expert Support",
    subtitle: "Before & after sales",
  },
];

/**
 * Static home page hero with the original design and copy.
 */
export default function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-b from-hero via-[#F3F7FF] to-white">
      {/* Soft background glows */}
      <div
        className="pointer-events-none absolute -left-24 top-10 size-72 rounded-full bg-brand/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-16 top-0 size-96 rounded-full bg-violet/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-white to-transparent"
        aria-hidden="true"
      />

      <div className="container-x relative pb-8 pt-9 sm:pb-10 sm:pt-12 lg:pb-12 lg:pt-14">
        <div className="grid items-center gap-9 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8">
          {/* Copy */}
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand sm:text-[11px]">
              <span className="h-px w-6 bg-brand/50" aria-hidden="true" />
              Power your ideas. Anywhere.
            </p>

            <h1 className="mt-3.5 text-[38px] font-extrabold leading-[1.04] tracking-[-0.04em] text-ink min-[420px]:text-[44px] sm:text-[54px] lg:text-[56px] xl:text-[62px]">
              <span className="block">Latest Laptops</span>
              <span className="block">for a Smarter</span>
              <span className="block bg-linear-to-r from-brand via-[#4650f5] to-violet bg-clip-text pb-1 text-transparent">
                Tomorrow
              </span>
            </h1>

            <p className="mt-4 max-w-[490px] text-[14px] leading-relaxed text-ink-600 sm:mt-5 sm:text-[15px]">
              High-performance laptops for work, study, gaming and creativity.
              Top brands, honest prices and expert support — all in one place in
              Lahore.
            </p>

            <div className="mt-6 flex flex-col items-stretch gap-2.5 min-[430px]:flex-row min-[430px]:flex-wrap min-[430px]:items-center min-[430px]:gap-3 sm:mt-7">
              <Button
                to="/laptops"
                variant="primary"
                size="lg"
                className="w-full min-[430px]:w-auto"
              >
                Shop Laptops
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>

              <Button
                to="/contact"
                variant="white"
                size="lg"
                className="w-full border border-white/80 ring-1 ring-ink/5 min-[430px]:w-auto"
              >
                <span className="grid size-7 place-items-center rounded-full border border-ink/15 text-ink">
                  <HandCoins className="size-3.5" aria-hidden="true" />
                </span>
                Wholesale Inquiry
              </Button>
            </div>

            <div className="mt-8 max-w-[600px] border-t border-ink/10 pt-5 sm:mt-9">
              <FeatureStrip items={TRUST_ITEMS} variant="hero" />
            </div>
          </div>

          {/* Visual */}
          <div className="animate-fade-up delay-150 relative mx-auto w-full max-w-[600px] lg:mx-0 lg:max-w-none">
            <div
              className="pointer-events-none absolute -right-6 -top-6 size-40 rounded-full bg-brand/20 blur-2xl sm:size-56"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-8 left-4 size-40 rounded-full bg-violet/15 blur-2xl"
              aria-hidden="true"
            />

            <div className="relative w-[80%] sm:w-[84%] lg:w-[82%]">
              <div className="relative overflow-hidden rounded-[26px] bg-hero-2 shadow-hero ring-1 ring-white/70 sm:rounded-[34px]">
                <img
                  src="/images/hero-laptop.jpg"
                  alt="A colourful modern laptop ready for work, study and gaming"
                  width="1600"
                  height="1000"
                  fetchPriority="high"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-linear-to-tr from-ink/15 via-transparent to-white/10"
                  aria-hidden="true"
                />
              </div>

              {/* Floating mini highlight */}
              <div className="absolute -bottom-4 left-3 flex items-center gap-2.5 rounded-2xl border border-white/70 bg-white/95 px-3.5 py-2.5 shadow-card backdrop-blur sm:-left-4 sm:bottom-5 sm:gap-3 sm:px-4 sm:py-3">
                <span className="grid size-9 place-items-center rounded-xl bg-brand-light text-brand">
                  <ShieldCheck className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="leading-tight">
                  <span className="block text-[11.5px] font-extrabold text-ink sm:text-[12.5px]">
                    Genuine Products
                  </span>
                  <span className="mt-0.5 block text-[10px] font-medium text-ink-500 sm:text-[10.5px]">
                    With official warranty
                  </span>
                </span>
              </div>
            </div>

            {/* Script note, like the reference's handwritten margin note */}
            <div
              className="pointer-events-none absolute right-0 top-3 z-10 w-[58px] rotate-[7deg] select-none text-center sm:top-6 sm:w-[86px] lg:w-[84px] xl:w-[88px]"
              aria-hidden="true"
            >
              <span className="block font-script text-[21px] font-bold leading-[0.98] text-ink/75 sm:text-[26px] lg:text-[28px]">
                Work
                <br />
                Create
                <br />
                Game
                <br />
                Belong
              </span>
              <Heart
                className="mx-auto mt-1.5 size-[18px] rotate-[8deg] text-ink/60"
                strokeWidth={1.8}
              />
            </div>
          </div>
        </div>

        {/* Mobile-only quick category links to echo the reference's density */}
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-ink-500 lg:hidden">
          <span className="text-ink-400">Popular:</span>
          <Link
            to="/products?q=gaming"
            className="transition-colors hover:text-brand"
          >
            Gaming
          </Link>
          <Link
            to="/products?q=business"
            className="transition-colors hover:text-brand"
          >
            Business
          </Link>
          <Link
            to="/products?condition=used"
            className="transition-colors hover:text-brand"
          >
            Used laptops
          </Link>
          <Link
            to="/accessories"
            className="transition-colors hover:text-brand"
          >
            Accessories
          </Link>
        </div>
      </div>
    </section>
  );
}
