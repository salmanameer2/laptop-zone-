import PageHeader from "../components/common/PageHeader";
import ProductListing from "../components/products/ProductListing";
import usePageMeta from "../hooks/usePageMeta";

const CONDITION_QUICK_FILTER = {
  key: "condition",
  label: "Filter laptops by condition",
  options: [
    { value: "all", label: "All Laptops" },
    { value: "new", label: "New" },
    { value: "used", label: "Used" },
    { value: "refurbished", label: "Refurbished" },
  ],
};

/**
 * Laptops listing — locked to laptops with condition quick tabs.
 */
export default function Laptops() {
  usePageMeta({
    title: "Laptops",
    description:
      "Find new, used and refurbished laptops in Lahore for work, study, gaming and creativity — clear specifications, condition labels and expert support.",
    path: "/laptops",
  });

  return (
    <>
      <PageHeader
        eyebrow="Laptops in Lahore"
        title="Find Your Next Laptop"
        description="New, used and refurbished laptops for work, study, gaming and creativity — with honest specifications, clear condition labels and support you can rely on."
        breadcrumb={[{ label: "Laptops" }]}
      />
      <ProductListing
        fixedType="laptop"
        quickFilter={CONDITION_QUICK_FILTER}
        emptyMessage="Assalam o Alaikum Laptop Zone By JK! I'm looking for a laptop but couldn't find the right model on your website. Can you help me choose one?"
      />
    </>
  );
}
