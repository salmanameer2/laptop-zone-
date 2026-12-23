import { Link } from "react-router-dom";
import { ArrowRight, Home, Laptop } from "lucide-react";
import Button from "../components/common/Button";
import usePageMeta from "../hooks/usePageMeta";

const QUICK_LINKS = [
  { label: "All Products", to: "/products" },
  { label: "Laptops", to: "/laptops" },
  { label: "Accessories", to: "/accessories" },
  { label: "About Us", to: "/about" },
  { label: "Contact", to: "/contact" },
];

/**
 * Friendly 404 page for unknown routes.
 */
export default function NotFound() {
  usePageMeta({
    title: "Page Not Found",
    description: "The page you are looking for could not be found.",
    noindex: true,
  });

  return (
    <section className="relative isolate overflow-hidden bg-linear-to-b from-hero via-[#F5F8FF] to-white">
      <div
        className="pointer-events-none absolute -left-24 top-8 size-72 rounded-full bg-brand/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-20 bottom-0 size-80 rounded-full bg-violet/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="container-x relative flex flex-col items-center py-16 text-center sm:py-24">
        <p className="bg-linear-to-r from-brand via-[#4650f5] to-violet bg-clip-text pb-2 text-[104px] font-extrabold leading-none tracking-[-0.07em] text-transparent sm:text-[148px]">
          404
        </p>
        <span className="-mt-3 grid size-14 place-items-center rounded-2xl border border-white bg-white text-brand shadow-card sm:-mt-4 sm:size-16">
          <Laptop className="size-7" aria-hidden="true" />
        </span>

        <h1 className="mt-6 max-w-2xl text-[26px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[36px]">
          Looks like this page took a day off
        </h1>
        <p className="mt-3.5 max-w-lg text-[13.5px] leading-relaxed text-ink-600 sm:text-[14.5px]">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
          Let&apos;s get you back to the good stuff — genuine laptops, honest
          prices and helpful people.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button to="/" size="lg">
            <Home className="size-4" aria-hidden="true" />
            Back to Home
          </Button>
          <Button to="/laptops" variant="outline" size="lg">
            Browse Laptops
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] font-bold text-ink-600">
          {QUICK_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="transition-colors hover:text-brand"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
