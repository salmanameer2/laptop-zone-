import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  Clock,
  HandCoins,
  Headset,
  MessageSquareText,
  PackageSearch,
  Phone,
  RefreshCw,
  ShieldCheck,
  Truck,
  WifiOff,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Badge from "../components/common/Badge";
import Button from "../components/common/Button";
import ConditionBadge from "../components/common/ConditionBadge";
import EmptyState from "../components/common/EmptyState";
import InquiryForm from "../components/common/InquiryForm";
import Price from "../components/common/Price";
import StockBadge from "../components/common/StockBadge";
import ProductGallery from "../components/products/ProductGallery";
import RelatedProducts from "../components/products/RelatedProducts";
import SpecsTable from "../components/products/SpecsTable";
import {
  fetchPublicProductBySlug,
  fetchPublicProducts,
} from "../services/productService";
import usePageMeta from "../hooks/usePageMeta";
import { useSiteSettings } from "../context/SiteSettingsContext";
import {
  formatPKR,
  productWhatsAppUrl,
  wholesaleWhatsAppUrl,
} from "../utils/format";

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: "Genuine Product",
    subtitle: "100% original",
  },
  {
    icon: Truck,
    title: "Free Delivery",
    subtitle: "Across Lahore",
  },
  {
    icon: Headset,
    title: "Expert Support",
    subtitle: "Call or WhatsApp",
  },
];

function DetailsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading product details"
      className="container-x animate-pulse pb-12 pt-6"
    >
      <div className="h-3 w-48 rounded-full bg-surface" />
      <div className="mt-6 grid items-start gap-7 lg:grid-cols-[1.04fr_0.96fr] xl:gap-10">
        <div className="aspect-[5/4] rounded-3xl border border-line bg-surface" />
        <div className="space-y-4">
          <div className="h-6 w-32 rounded-full bg-surface" />
          <div className="h-9 w-4/5 rounded-full bg-surface" />
          <div className="h-4 w-1/2 rounded-full bg-surface" />
          <div className="h-10 w-2/5 rounded-full bg-surface" />
          <div className="h-4 w-2/3 rounded-full bg-surface" />
          <div className="h-20 w-full rounded-2xl bg-surface" />
          <div className="h-12 w-full rounded-full bg-surface" />
        </div>
      </div>
    </div>
  );
}

/**
 * Product details page (/products/:slug).
 * Fetches live public data by slug and shows retail information only —
 * wholesalePrice is never requested or rendered on the customer website.
 */
export default function ProductDetails() {
  const { slug } = useParams();
  const [product, setProduct] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);
  const { business } = useSiteSettings();
  const [related, setRelated] = useState([]);
  const requestRef = useRef(0);

  const productJsonLd = useMemo(() => {
    if (!product) return null;
    const origin =
      (business.siteUrl || "").replace(/\/+$/, "") ||
      (typeof window !== "undefined" ? window.location.origin : "");
    const productUrl = `${origin}/products/${product.slug || slug}`;
    const images =
      product.images?.length > 0
        ? product.images.map((image) =>
            /^https?:\/\//i.test(image) ? image : `${origin}${image}`,
          )
        : [`${origin}/images/categories/business.jpg`];
    const data = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      sku: product.sku || undefined,
      description:
        product.description || product.shortDescription || undefined,
      image: images,
      brand: product.brand
        ? { "@type": "Brand", name: product.brand }
        : undefined,
      category: product.categoryName || undefined,
      url: productUrl,
      offers: {
        "@type": "Offer",
        url: productUrl,
        priceCurrency: "PKR",
        price: product.price,
      },
    };
    return data;
  }, [business.siteUrl, product, slug]);

  usePageMeta({
    title: product
      ? product.name
      : status === "loading"
        ? "Loading Product"
        : "Product Not Found",
    description: product
      ? product.shortDescription || product.description || ""
      : "",
    path: `/products/${product?.slug || slug || ""}`,
    type: product ? "product" : "website",
    image: product?.images?.[0] || "",
    noindex: status === "error",
    jsonLd: productJsonLd,
  });

  useEffect(() => {
    const requestId = ++requestRef.current;
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active || requestId !== requestRef.current) return null;
        setStatus("loading");
        setError(null);
        setProduct(null);
        setRelated([]);
        return fetchPublicProductBySlug(slug);
      })
      .then((item) => {
        if (item === null || !active || requestId !== requestRef.current) {
          return;
        }
        if (!item) {
          setError({
            message: "The product you're looking for is no longer listed.",
            isNotFound: true,
          });
          setStatus("error");
          return;
        }
        setProduct(item);
        setStatus("success");
      })
      .catch((err) => {
        if (!active || requestId !== requestRef.current) return;
        setError({
          message: err?.message || "Unable to load this product right now.",
          isNotFound: Boolean(err?.isNotFound),
          isServerUnavailable: Boolean(err?.isServerUnavailable),
        });
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [slug, retryTick]);

  // Related products: same category when available, otherwise same type.
  useEffect(() => {
    if (!product) return undefined;
    let active = true;

    fetchPublicProducts({
      category: product.categorySlug || undefined,
      type: product.categorySlug ? undefined : product.type,
      limit: 5,
      sort: "newest",
    })
      .then((result) => {
        if (!active) return;
        setRelated(
          result.items
            .filter((item) => item.id !== product.id)
            .slice(0, 4),
        );
      })
      .catch(() => {
        if (active) setRelated([]);
      });

    return () => {
      active = false;
    };
  }, [product]);

  const retry = useCallback(() => setRetryTick((tick) => tick + 1), []);

  if (status === "loading") {
    return <DetailsSkeleton />;
  }

  if (status === "error" || !product) {
    const notFound = error?.isNotFound;
    return (
      <div className="container-x py-14 sm:py-20">
        <EmptyState
          icon={notFound ? PackageSearch : WifiOff}
          title={notFound ? "Product not found" : "Product could not be loaded"}
          headingLevel="h1"
          headingClassName="text-lg sm:text-xl"
          description={
            notFound
              ? "The product you're looking for may have been moved or is no longer listed. Browse our latest laptops and accessories instead — or message us and we'll help you find it."
              : error?.message ||
                "Please check your connection and try again. If the problem continues, message us on WhatsApp."
          }
          className="mx-auto max-w-2xl bg-white"
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              {!notFound && (
                <Button onClick={retry}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Try again
                </Button>
              )}
              <Button to="/products" variant={notFound ? "primary" : "outline"}>
                Browse All Products
              </Button>
              <Button to="/laptops" variant="outline">
                Shop Laptops
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const hasCategory = Boolean(product.categorySlug && product.categoryName);
  const listingPath = product.type === "laptop" ? "/laptops" : "/accessories";
  const listingLabel = product.type === "laptop" ? "Laptops" : "Accessories";
  const description =
    product.description ||
    product.shortDescription ||
    "Contact our team on WhatsApp for full details and availability.";
  const productImage = product.images[0] || "/images/categories/business.jpg";
  const badges =
    product.badges?.length > 0
      ? product.badges
      : product.badge
        ? [product.badge]
        : [];
  const highlights = product.highlights || [];
  const savings =
    product.saleActive && product.oldPrice > product.price
      ? product.oldPrice - product.price
      : 0;

  function scrollToInquiry() {
    document
      .getElementById("inquiry")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      {/* Gallery + summary */}
      <section className="relative overflow-hidden border-b border-line/70 bg-linear-to-b from-[#F2F6FF] via-white to-white">
        <div
          className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-violet/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="container-x relative pb-10 pt-5 sm:pb-12 sm:pt-6">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-ink-500"
          >
            <Link to="/" className="transition-colors hover:text-brand">
              Home
            </Link>
            <ChevronRight
              className="size-3.5 shrink-0 text-ink-400"
              aria-hidden="true"
            />
            <Link
              to={listingPath}
              className="transition-colors hover:text-brand"
            >
              {listingLabel}
            </Link>
            <ChevronRight
              className="size-3.5 shrink-0 text-ink-400"
              aria-hidden="true"
            />
            {hasCategory && (
              <>
                <Link
                  to={`/products?category=${encodeURIComponent(product.categorySlug)}`}
                  className="transition-colors hover:text-brand"
                >
                  {product.categoryName}
                </Link>
                <ChevronRight
                  className="size-3.5 shrink-0 text-ink-400"
                  aria-hidden="true"
                />
              </>
            )}
            <span className="font-semibold text-ink" aria-current="page">
              {product.name}
            </span>
          </nav>

          <div className="mt-6 grid items-start gap-7 lg:grid-cols-[1.04fr_0.96fr] xl:gap-10">
            <div className="lg:sticky lg:top-24">
              <ProductGallery key={product.id} product={product} />
            </div>

            <div className="animate-fade-up">
              <div className="flex flex-wrap items-center gap-2">
                {product.saleActive && product.discountPercent > 0 && (
                  <Badge tone="red" size="md">
                    -{product.discountPercent}% Sale
                  </Badge>
                )}
                {badges.map((badge) => (
                  <Badge key={badge.label} tone={badge.tone} size="md">
                    {badge.label}
                  </Badge>
                ))}
                <ConditionBadge condition={product.condition} />
                {hasCategory && (
                  <Link
                    to={`/products?category=${encodeURIComponent(product.categorySlug)}`}
                    className="ml-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-brand transition-colors hover:text-brand-dark"
                  >
                    {product.categoryName}
                  </Link>
                )}
              </div>

              <h1 className="mt-3 text-[27px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[33px] xl:text-[36px]">
                {product.name}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px]">
                {product.brand && (
                  <span className="font-medium text-ink-500">
                    Brand:{" "}
                    <span className="font-bold text-ink">{product.brand}</span>
                  </span>
                )}
                {product.brand && product.sku && (
                  <span
                    className="hidden h-3.5 w-px bg-line sm:inline-block"
                    aria-hidden="true"
                  />
                )}
                {product.sku && (
                  <span className="font-medium text-ink-500">
                    SKU:{" "}
                    <span className="font-semibold text-ink-700">
                      {product.sku}
                    </span>
                  </span>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                <Price
                  value={product.price}
                  oldValue={product.oldPrice}
                  size="xl"
                />
                {product.saleActive && product.discountPercent > 0 && (
                  <span className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-extrabold text-danger ring-1 ring-danger/15">
                    Save {product.discountPercent}%
                  </span>
                )}
              </div>
              {product.saleActive && savings > 0 && (
                <p className="mt-1.5 text-[11.5px] font-semibold text-danger">
                  Sale price — you save {formatPKR(savings)} (regular price{" "}
                  {formatPKR(product.oldPrice)}).
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <StockBadge stock={product.stock} size="md" />
                <span className="h-3 w-px bg-line" aria-hidden="true" />
                <span className="text-[11.5px] font-medium text-ink-500">
                  Retail price · Wholesale pricing on request
                </span>
              </div>

              <p className="mt-4 text-[13.5px] leading-relaxed text-ink-600">
                {product.shortDescription || description}
              </p>

              {highlights.length > 0 ? (
                <div className="mt-4 rounded-2xl border border-line bg-surface px-4 py-3.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-ink-400">
                    Highlights
                  </p>
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {highlights.map((highlight) => (
                      <li
                        key={highlight}
                        className="flex items-start gap-1.5 text-[12.5px] font-semibold leading-snug text-ink"
                      >
                        <span
                          className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand"
                          aria-hidden="true"
                        />
                        {highlight}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                product.shortSpecs && (
                  <div className="mt-4 rounded-2xl border border-line bg-surface px-4 py-3.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-ink-400">
                      At a glance
                    </p>
                    <p className="mt-1.5 text-[13px] font-bold leading-snug text-ink">
                      {product.shortSpecs}
                    </p>
                  </div>
                )
              )}

              <div className="mt-5 flex flex-col gap-2.5 min-[430px]:flex-row">
                <a
                  href={productWhatsAppUrl(product)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-whatsapp-dark px-5 text-[13px] font-bold text-white shadow-[0_12px_26px_-14px_rgba(29,168,81,0.9)] transition-all duration-200 hover:bg-[#178c43] active:scale-[0.98] sm:h-[52px] sm:text-sm"
                >
                  <FaWhatsapp className="size-5" aria-hidden="true" />
                  Inquire on WhatsApp
                </a>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={scrollToInquiry}
                  className="border-ink/15"
                >
                  <MessageSquareText className="size-4" aria-hidden="true" />
                  Send an Inquiry
                </Button>
              </div>

              <a
                href={wholesaleWhatsAppUrl(product)}
                target="_blank"
                rel="noreferrer"
                className="group mt-3.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-ink-600 transition-colors hover:text-brand"
              >
                <HandCoins className="size-3.5 text-brand" aria-hidden="true" />
                Buying in bulk? Ask for wholesale pricing
                <ArrowRight
                  className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>

              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-line pt-5 sm:gap-3">
                {TRUST_POINTS.map((point) => {
                  const Icon = point.icon;
                  return (
                    <div key={point.title} className="text-center">
                      <span className="mx-auto grid size-9 place-items-center rounded-xl bg-brand-light text-brand">
                        <Icon className="size-[18px]" aria-hidden="true" />
                      </span>
                      <p className="mt-2 text-[11px] font-bold leading-tight text-ink">
                        {point.title}
                      </p>
                      <p className="mt-0.5 text-[10px] leading-tight text-ink-500">
                        {point.subtitle}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overview + specifications */}
      <section className="container-x py-10 sm:py-12">
        <div className="grid items-start gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand">
              Product Details
            </p>
            <h2 className="mt-2 text-[24px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[28px]">
              Overview
            </h2>
            <p className="mt-3.5 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-600">
              {description}
            </p>

            <div className="mt-6 rounded-2xl border border-line bg-surface p-4 text-[12px] leading-relaxed text-ink-600">
              <span className="font-bold text-ink">Please note: </span>
              Product photos are for illustration. Specifications and box
              contents may vary slightly by batch — confirm exact details and
              availability with our team before ordering.
            </div>
          </div>

          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand">
              Specifications
            </p>
            <h2 className="mt-2 text-[24px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[28px]">
              Technical Specifications
            </h2>
            <div className="mt-4">
              {product.specEntries?.length > 0 ? (
                <SpecsTable entries={product.specEntries} />
              ) : (
                <p className="rounded-2xl border border-dashed border-line bg-surface/60 px-5 py-6 text-[12.5px] text-ink-500">
                  Detailed specifications for this product are not listed yet.
                  Message us on WhatsApp and we&apos;ll share the full details.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Inquiry form */}
      <section
        id="inquiry"
        className="scroll-mt-24 border-y border-line bg-surface"
      >
        <div className="container-x py-11 sm:py-12">
          <div className="grid items-start gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
            <div>
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-brand">
                Have a Question?
              </p>
              <h2 className="mt-2 text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[30px]">
                Ask About This{" "}
                {product.type === "laptop" ? "Laptop" : "Accessory"}
              </h2>
              <p className="mt-3.5 text-[13.5px] leading-relaxed text-ink-600">
                Fill in the form and our team will get back to you with
                availability, the best price and delivery details. Prefer to
                chat? Message us on WhatsApp — we usually reply quickly during
                store hours.
              </p>

              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
                <img
                  src={productImage}
                  alt={`${product.name}${product.brand ? ` by ${product.brand}` : ""}`}
                  className="size-16 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <p className="line-clamp-1 text-[12.5px] font-extrabold text-ink">
                    {product.name}
                  </p>
                  <p className="mt-1 text-[14px] font-extrabold leading-none text-ink">
                    {formatPKR(product.price)}
                  </p>
                  <StockBadge stock={product.stock} className="mt-1.5" />
                </div>
              </div>

              <ul className="mt-5 space-y-3 text-[12.5px] text-ink-600">
                <li className="flex items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-whatsapp-dark shadow-soft">
                    <FaWhatsapp className="size-4" aria-hidden="true" />
                  </span>
                  <a
                    href={productWhatsAppUrl(product)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-ink transition-colors hover:text-brand"
                  >
                    Chat on WhatsApp: {business.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-brand shadow-soft">
                    <Phone className="size-3.5" aria-hidden="true" />
                  </span>
                  <a
                    href={business.phoneHref}
                    className="font-semibold text-ink transition-colors hover:text-brand"
                  >
                    Call us: {business.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-brand shadow-soft">
                    <Clock className="size-3.5" aria-hidden="true" />
                  </span>
                  <span className="leading-relaxed">
                    {business.hours.map((slot) => (
                      <span key={slot.days} className="block">
                        {slot.days}:{" "}
                        <span className="font-semibold text-ink-700">
                          {slot.time}
                        </span>
                      </span>
                    ))}
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">
              <InquiryForm
                key={product.id}
                inquiryType="Product"
                productId={product.id}
                productName={product.name}
              />
            </div>
          </div>
        </div>
      </section>

      <RelatedProducts products={related} />
    </>
  );
}
