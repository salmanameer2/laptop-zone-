import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  business: {
    name: "Laptop Zone Lahore",
    city: "Lahore",
    description:
      "New, used and refurbished laptops in Lahore with honest prices.",
    siteUrl: "https://laptopzone.pk/",
    heroImage: "",
  },
}));

vi.mock("../context/SiteSettingsContext", () => ({
  useSiteSettings: () => ({ business: mocks.business, loading: false }),
}));

import usePageMeta from "./usePageMeta";

const DEFAULT_BUSINESS = { ...mocks.business };

function Probe(props) {
  usePageMeta(props);
  return null;
}

function meta(attribute, key) {
  return document.head.querySelector(`meta[${attribute}="${key}"]`);
}

beforeEach(() => {
  mocks.business = { ...DEFAULT_BUSINESS };
  document.title = "";
  document
    .querySelectorAll(
      "meta[data-lz-managed], link[data-lz-managed], #lz-page-jsonld",
    )
    .forEach((element) => element.remove());
});

afterEach(() => {
  document
    .querySelectorAll(
      "meta[data-lz-managed], link[data-lz-managed], #lz-page-jsonld",
    )
    .forEach((element) => element.remove());
});

describe("usePageMeta", () => {
  it("sets dynamic title, description, canonical, Open Graph, Twitter, and JSON-LD", () => {
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "ASUS ROG Strix G16",
      offers: {
        "@type": "Offer",
        price: "200000",
        priceCurrency: "PKR",
      },
    };

    const { container } = render(
      <Probe
        title="ASUS ROG Strix G16"
        description="Gaming laptop with RTX 4060 graphics."
        path="/products/asus-rog-strix-g16"
        type="product"
        image="/images/products/rog.jpg"
        jsonLd={jsonLd}
      />,
    );

    expect(document.title).toBe(
      "ASUS ROG Strix G16 | Laptop Zone Lahore Lahore",
    );
    expect(meta("name", "description").getAttribute("content")).toBe(
      "Gaming laptop with RTX 4060 graphics.",
    );
    expect(meta("name", "robots").getAttribute("content")).toBe(
      "index, follow",
    );

    const canonical = document.head.querySelector('link[rel="canonical"]');
    expect(canonical.getAttribute("href")).toBe(
      "https://laptopzone.pk/products/asus-rog-strix-g16",
    );

    expect(meta("property", "og:title").getAttribute("content")).toBe(
      document.title,
    );
    expect(meta("property", "og:type").getAttribute("content")).toBe("product");
    expect(meta("property", "og:url").getAttribute("content")).toBe(
      "https://laptopzone.pk/products/asus-rog-strix-g16",
    );
    expect(meta("property", "og:site_name").getAttribute("content")).toBe(
      "Laptop Zone Lahore",
    );
    expect(meta("property", "og:image").getAttribute("content")).toBe(
      "https://laptopzone.pk/images/products/rog.jpg",
    );

    expect(meta("name", "twitter:card").getAttribute("content")).toBe(
      "summary_large_image",
    );
    expect(meta("name", "twitter:title").getAttribute("content")).toBe(
      document.title,
    );
    expect(meta("name", "twitter:description").getAttribute("content")).toBe(
      "Gaming laptop with RTX 4060 graphics.",
    );
    expect(meta("name", "twitter:image").getAttribute("content")).toBe(
      "https://laptopzone.pk/images/products/rog.jpg",
    );

    const script = container.ownerDocument.getElementById("lz-page-jsonld");
    expect(script).toBeTruthy();
    expect(script.type).toBe("application/ld+json");
    expect(JSON.parse(script.textContent)).toEqual(jsonLd);
  });

  it("supports noindex, fallback copy, origin fallback, and JSON-LD lifecycle", () => {
    mocks.business = {
      ...DEFAULT_BUSINESS,
      siteUrl: "",
    };

    const { rerender, unmount } = render(
      <Probe
        title="Contact"
        path="/contact"
        jsonLd={{ "@type": "Organization", name: "Laptop Zone" }}
      />,
    );

    const origin = window.location.origin;
    expect(document.title).toBe("Contact | Laptop Zone Lahore Lahore");
    expect(meta("name", "description").getAttribute("content")).toBe(
      "New, used and refurbished laptops in Lahore with honest prices.",
    );
    expect(
      document.head.querySelector('link[rel="canonical"]').getAttribute("href"),
    ).toBe(`${origin}/contact`);
    expect(meta("property", "og:image").getAttribute("content")).toBe(
      `${origin}/images/hero-laptop.jpg`,
    );
    expect(document.getElementById("lz-page-jsonld")).toBeTruthy();

    rerender(
      <Probe
        title=""
        description=""
        path="/about"
        noindex
        jsonLd={null}
      />,
    );

    expect(document.title).toBe(
      "Laptop Zone Lahore | New, Used & Refurbished Laptops in Lahore",
    );
    expect(meta("name", "robots").getAttribute("content")).toBe(
      "noindex, nofollow",
    );
    expect(document.getElementById("lz-page-jsonld")).toBeNull();

    rerender(
      <Probe
        title="About"
        path="/about"
        jsonLd={{ "@type": "AboutPage", name: "About" }}
      />,
    );
    expect(document.getElementById("lz-page-jsonld")).toBeTruthy();

    unmount();
    expect(document.getElementById("lz-page-jsonld")).toBeNull();
  });
});
