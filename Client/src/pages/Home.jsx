import Hero from "../components/home/Hero";
import BrandStrip from "../components/home/BrandStrip";
import CategoryGrid from "../components/home/CategoryGrid";
import BusinessIntro from "../components/home/BusinessIntro";
import FeaturedProducts from "../components/home/FeaturedProducts";
import PromoBanners from "../components/home/PromoBanners";
import ServiceStrip from "../components/home/ServiceStrip";
import TestimonialsSection from "../components/home/TestimonialsSection";
import Newsletter from "../components/home/Newsletter";
import usePageMeta from "../hooks/usePageMeta";

/**
 * Home page — section order mirrors the design reference:
 * dark announcement bar + header (layout) → hero + trust items → brand strip
 * → shop by category → business introduction → top picks → promo banners →
 * service strip → testimonials → newsletter → footer (layout).
 */
export default function Home() {
  usePageMeta({
    title: "",
    description:
      "Laptop Zone By JK — quality laptops and accessories in Lahore. HP, Dell, Lenovo, Toshiba and other leading brands, with honest prices and friendly customer service.",
    path: "/",
  });

  return (
    <>
      <Hero />
      <BrandStrip />
      <CategoryGrid />
      <BusinessIntro />
      <FeaturedProducts />
      <PromoBanners />
      <ServiceStrip />
      <TestimonialsSection />
      <Newsletter />
    </>
  );
}
