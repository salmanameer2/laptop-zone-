import PageHeader from "../components/common/PageHeader";
import ProductListing from "../components/products/ProductListing";
import usePageMeta from "../hooks/usePageMeta";

const TYPE_QUICK_FILTER = {
  key: "type",
  label: "Filter by product type",
  options: [
    { value: "all", label: "All Products" },
    { value: "laptop", label: "Laptops" },
    { value: "accessory", label: "Accessories" },
  ],
};

/**
 * All Products — complete catalogue with search, filters, sort and paging.
 */
export default function Products() {
  usePageMeta({
    title: "All Products",
    description:
      "Browse every laptop and accessory at Laptop Zone By JK Lahore. Filter by category, condition, brand, price and availability, then inquire on WhatsApp.",
    path: "/products",
  });

  return (
    <>
      <PageHeader
        eyebrow="Explore Our Range"
        title="All Products"
        description="Every laptop and accessory we stock in one place. Use the filters to narrow down by category, condition, brand, price and availability — then reach us on WhatsApp to confirm your order."
        breadcrumb={[{ label: "All Products" }]}
      />
      <ProductListing
        quickFilter={TYPE_QUICK_FILTER}
        emptyMessage="Assalam o Alaikum Laptop Zone By JK! I was browsing your products page and couldn't find what I need. Can you help me find the right laptop or accessory?"
      />
    </>
  );
}
