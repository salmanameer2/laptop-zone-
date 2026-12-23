import PageHeader from "../components/common/PageHeader";
import ProductListing from "../components/products/ProductListing";
import usePageMeta from "../hooks/usePageMeta";

/**
 * Accessories listing — locked to accessory products.
 */
export default function Accessories() {
  usePageMeta({
    title: "Laptop Accessories",
    description:
      "Shop laptop bags, mice, keyboards, headphones and chargers at Laptop Zone By JK Lahore — genuine accessories with honest pricing and expert advice.",
    path: "/accessories",
  });

  return (
    <>
      <PageHeader
        eyebrow="Complete Your Setup"
        title="Laptop Accessories"
        description="Bags, mice, keyboards, headphones and chargers picked to protect and power your laptop. Every accessory is available at our Lahore store with honest pricing."
        breadcrumb={[{ label: "Accessories" }]}
      />
      <ProductListing
        fixedType="accessory"
        emptyMessage="Assalam o Alaikum Laptop Zone By JK! I'm looking for a laptop accessory. Can you tell me what you have available?"
      />
    </>
  );
}
