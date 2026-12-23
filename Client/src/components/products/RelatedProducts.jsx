import SectionHeading from "../common/SectionHeading";
import ProductCard from "./ProductCard";

/**
 * Related products row shown at the bottom of the product details page.
 */
export default function RelatedProducts({ products = [] }) {
  if (products.length === 0) return null;

  return (
    <section className="container-x pb-14 pt-2 sm:pb-16">
      <SectionHeading
        eyebrow="You May Also Like"
        title="Related Products"
        action={{ label: "View All Products", to: "/products" }}
      />
      <div className="mt-6 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
