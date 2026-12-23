import { useState } from "react";
import { CheckCircle2, Heart, Mail, Send } from "lucide-react";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Dark indigo newsletter band with an email capture form (UI only in
 * Phase 1 — no data is sent or stored until the backend is connected).
 */
export default function Newsletter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | error | success

  function handleChange(event) {
    setEmail(event.target.value);
    if (status !== "idle") setStatus("idle");
  }

  function handleSubmit(event) {
    event.preventDefault();
    const value = email.trim();

    if (!EMAIL_PATTERN.test(value)) {
      setStatus("error");
      return;
    }

    setStatus("success");
    setEmail("");
  }

  return (
    <section
      aria-labelledby="newsletter-heading"
      className="relative isolate overflow-hidden bg-linear-to-br from-newsletter via-[#241e3d] to-newsletter-dark text-white"
    >
      {/* Ambient glows */}
      <div
        className="pointer-events-none absolute -left-20 -top-24 size-72 rounded-full bg-violet/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 right-1/4 size-72 rounded-full bg-brand/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="container-x relative py-11 sm:py-12 lg:py-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-[#b9adff] sm:text-[11px]">
              Stay Updated
            </p>
            <h2
              id="newsletter-heading"
              className="mt-2.5 max-w-[540px] text-[25px] font-extrabold leading-[1.12] tracking-[-0.03em] text-white sm:text-[32px] lg:text-[34px]"
            >
              Exclusive Deals. New Launches. Expert Tips.
            </h2>
            <p className="mt-3 max-w-[480px] text-[13px] leading-relaxed text-white/65 sm:text-[13.5px]">
              Subscribe to get the latest offers, laptop guides and tech
              updates — straight to your inbox.
            </p>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-6 w-full max-w-[470px]"
              aria-label="Newsletter subscription"
            >
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>

              <div
                className={`flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-[0_16px_40px_-18px_rgba(0,0,0,0.65)] ring-2 transition-colors ${
                  status === "error"
                    ? "ring-danger/70"
                    : "ring-transparent focus-within:ring-[#8f7bff]/60"
                }`}
              >
                <Mail
                  className="size-[17px] shrink-0 text-ink-400"
                  aria-hidden="true"
                />
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={handleChange}
                  aria-invalid={status === "error"}
                  aria-describedby="newsletter-status"
                  className="h-9 min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-ink-400"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-violet px-4 text-[12px] font-bold text-white transition-all duration-200 hover:bg-violet-dark active:scale-[0.97] sm:px-5"
                >
                  Subscribe
                  <Send className="size-3.5" aria-hidden="true" />
                </button>
              </div>

              <div
                id="newsletter-status"
                aria-live="polite"
                className="min-h-[22px] pt-2"
              >
                {status === "error" && (
                  <p className="text-[11.5px] font-medium text-[#ffb4b4]">
                    Please enter a valid email address, e.g. you@example.com.
                  </p>
                )}
                {status === "success" && (
                  <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#9ff0c0]">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    You&apos;re subscribed! Watch your inbox for our best
                    deals.
                  </p>
                )}
                {status === "idle" && (
                  <p className="text-[11px] text-white/45">
                    No spam. Unsubscribe anytime.
                  </p>
                )}
              </div>
            </form>
          </div>

          {/* Visual (desktop) */}
          <div className="relative hidden lg:block" aria-hidden="true">
            <div className="relative ml-auto w-full max-w-[430px]">
              <div className="overflow-hidden rounded-[26px] shadow-hero ring-1 ring-white/15">
                <img
                  src="/images/newsletter-laptop.jpg"
                  alt=""
                  width="1200"
                  height="700"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
              <div
                className="pointer-events-none absolute inset-0 rounded-[26px] bg-linear-to-tr from-newsletter-dark/70 via-transparent to-transparent"
                aria-hidden="true"
              />

              <div className="absolute -right-5 -top-8 w-[130px] rotate-[7deg] select-none text-center">
                <span className="block font-script text-[26px] font-bold leading-[1.02] text-white">
                  Better Tech
                  <br />
                  Brighter
                  <br />
                  Tomorrow
                </span>
                <Heart
                  className="mx-auto mt-1.5 size-5 rotate-[8deg] text-[#ff8fb1]"
                  strokeWidth={1.8}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
