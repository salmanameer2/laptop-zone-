import { Quote } from "lucide-react";
import StarRating from "../common/StarRating";
import { testimonials } from "../../data/testimonials";
import { useSiteSettings } from "../../context/SiteSettingsContext";

const AVATAR_COLORS = [
  "bg-brand-light text-brand",
  "bg-violet/10 text-violet",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
];

function initialsOf(name) {
  return String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

/**
 * Customer testimonials: serif heading on the left, the business-provided
 * 3.8/5 rating, and the four customer reviews supplied by the business on the
 * right (horizontally scrollable below desktop, matching the reference).
 */
export default function TestimonialsSection() {
  const { business } = useSiteSettings();

  return (
    <section
      aria-labelledby="testimonials-heading"
      className="border-y border-line/70 bg-surface"
    >
      <div className="container-x py-11 sm:py-13 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-[0.82fr_2.18fr] lg:items-start lg:gap-10">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand sm:text-[11px]">
              Customer Reviews
            </p>
            <h2
              id="testimonials-heading"
              className="mt-2.5 font-serif text-[30px] font-bold leading-[1.12] tracking-[-0.01em] text-ink sm:text-[36px]"
            >
              What Our
              <br />
              Customers Say
            </h2>

            <div className="mt-5 flex items-center gap-3">
              <StarRating
                rating={Number(business.rating) || 0}
                size="md"
                showValue
              />
              <span className="text-[11px] font-bold text-ink">
                {Number(business.rating || 0).toFixed(1)} / 5
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-ink-500">
              Business-provided rating — customer reviews supplied by the
              business, not an independently verified score.
            </p>

            <p className="mt-4 max-w-[300px] text-[13px] leading-relaxed text-ink-600">
              Real customers share their experience with {business.name} — from
              budget-friendly laptops to honest, friendly service.
            </p>
          </div>

          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
            {testimonials.map((testimonial, index) => (
              <figure
                key={testimonial.id}
                className="flex min-w-[84%] snap-start flex-col rounded-2xl border border-line bg-white p-5 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:min-w-[46%] lg:min-w-0"
              >
                <Quote
                  className="size-6 shrink-0 text-brand/25"
                  aria-hidden="true"
                />
                <blockquote className="mt-3 flex-1 text-[13px] leading-relaxed text-ink-600">
                  “{testimonial.quote}”
                </blockquote>

                <figcaption className="mt-5 flex items-center gap-2.5 border-t border-line/80 pt-4">
                  <span
                    aria-hidden="true"
                    className={`grid size-10 shrink-0 place-items-center rounded-full text-[12px] font-extrabold ${
                      AVATAR_COLORS[index % AVATAR_COLORS.length]
                    }`}
                  >
                    {initialsOf(testimonial.name)}
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-[12.5px] font-extrabold text-ink">
                      {testimonial.name}
                    </span>
                    {testimonial.location && (
                      <span className="mt-0.5 block text-[10.5px] font-medium text-ink-500">
                        {testimonial.location}
                      </span>
                    )}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
