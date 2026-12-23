import { Link } from "react-router-dom";
import { ArrowRight, Heart } from "lucide-react";

/**
 * Two side-by-side promotional banners (dark gaming + light thin & light),
 * mirroring the reference layout.
 */
export default function PromoBanners() {
  return (
    <section
      aria-label="Featured collections"
      className="container-x py-2 sm:py-3"
    >
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        {/* Gaming banner (dark) */}
        <article className="group relative isolate overflow-hidden rounded-2xl bg-promo text-white sm:rounded-3xl">
          <img
            src="/images/promo-gaming.jpg"
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-y-0 right-0 h-full w-[66%] object-cover object-center opacity-95 transition-transform duration-700 group-hover:scale-105"
          />
          <div
            className="absolute inset-0 bg-linear-to-r from-promo via-promo/95 to-promo/10 sm:via-promo/85"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-linear-to-t from-promo/70 via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="relative z-10 flex min-h-[232px] max-w-[80%] flex-col justify-center px-6 py-7 sm:min-h-[256px] sm:max-w-[64%] sm:px-8">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#7dd3fc] sm:text-[10.5px]">
              Gaming Laptops
            </p>
            <h3 className="mt-2 text-[26px] font-extrabold leading-[1.06] tracking-[-0.03em] sm:text-[32px]">
              Built to Win
            </h3>
            <p className="mt-2.5 max-w-[230px] text-[12px] leading-relaxed text-white/70 sm:text-[12.5px]">
              High FPS. Faster response. Ultimate performance.
            </p>
            <div className="mt-5">
              <Link
                to="/products?category=gaming-laptops"
                className="group/btn inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-4 pr-1.5 text-[11.5px] font-bold text-ink shadow-soft transition-all duration-200 hover:bg-hero active:scale-[0.98]"
              >
                Explore Gaming Laptops
                <span className="grid size-7 place-items-center rounded-full bg-ink text-white transition-transform duration-200 group-hover/btn:translate-x-0.5">
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </Link>
            </div>
          </div>
        </article>

        {/* Thin & Light banner (light) */}
        <article className="group relative isolate overflow-hidden rounded-2xl bg-[#e9f0f8] text-ink sm:rounded-3xl">
          <img
            src="/images/promo-thin.jpg"
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-y-0 right-0 h-full w-[62%] object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div
            className="absolute inset-0 bg-linear-to-r from-[#e9f0f8] via-[#e9f0f8]/95 to-[#e9f0f8]/5 sm:via-[#e9f0f8]/85"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-linear-to-t from-[#dfe8f4]/60 via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="relative z-10 flex min-h-[232px] max-w-[80%] flex-col justify-center px-6 py-7 sm:min-h-[256px] sm:max-w-[64%] sm:px-8">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-brand sm:text-[10.5px]">
              Thin &amp; Light
            </p>
            <h3 className="mt-2 text-[26px] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[30px]">
              Thin. Light. Powerful.
            </h3>
            <p className="mt-2.5 max-w-[230px] text-[12px] leading-relaxed text-ink-600 sm:text-[12.5px]">
              Premium laptops for work, travel and everything in between.
            </p>
            <div className="mt-5">
              <Link
                to="/products?category=thin-light-laptops"
                className="group/btn inline-flex h-10 items-center gap-1.5 rounded-full bg-white pl-4 pr-1.5 text-[11.5px] font-bold text-ink shadow-soft ring-1 ring-ink/5 transition-all duration-200 hover:bg-ink hover:text-white active:scale-[0.98]"
              >
                Explore Thin &amp; Light
                <span className="grid size-7 place-items-center rounded-full bg-ink text-white transition-colors duration-200 group-hover/btn:bg-brand">
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </Link>
            </div>
          </div>

          {/* Script note (decorative) */}
          <div
            className="pointer-events-none absolute right-3 top-4 z-10 hidden w-[74px] rotate-[8deg] select-none text-center sm:block"
            aria-hidden="true"
          >
            <span className="block font-script text-[21px] font-bold leading-[1.02] text-ink/70">
              More Done
              <br />
              Everywhere
            </span>
            <Heart
              className="mx-auto mt-1 size-4 rotate-[8deg] text-ink/50"
              strokeWidth={1.8}
            />
          </div>
        </article>
      </div>
    </section>
  );
}
