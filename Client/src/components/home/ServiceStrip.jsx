import {
  CreditCard,
  Headset,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import FeatureStrip from "../common/FeatureStrip";

const SERVICES = [
  {
    icon: Truck,
    title: "Free Shipping",
    subtitle: "Across Lahore",
  },
  {
    icon: CreditCard,
    title: "Easy EMI Options",
    subtitle: "On selected bank cards",
  },
  {
    icon: RotateCcw,
    title: "7-Day Returns",
    subtitle: "Hassle-free & simple",
  },
  {
    icon: ShieldCheck,
    title: "Official Warranty",
    subtitle: "100% genuine products",
  },
  {
    icon: Headset,
    title: "Expert Support",
    subtitle: "Chat, call or visit us",
  },
];

/**
 * Five-item service strip shown between the promo banners and testimonials.
 */
export default function ServiceStrip() {
  return (
    <section aria-label="Our services" className="container-x py-8 sm:py-9">
      <div className="rounded-2xl border border-line bg-white px-5 py-6 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:px-7">
        <FeatureStrip items={SERVICES} variant="light" />
      </div>
    </section>
  );
}
