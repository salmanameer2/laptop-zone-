import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import ProductCard from "./ProductCard";
import { normalizePublicProduct } from "../../services/adapters";

const BASE_RAW = {
  id: "prod-1",
  name: "ASUS ROG Strix G16",
  slug: "asus-rog-strix-g16",
  sku: "LZ-ROG-G16",
  brand: "ASUS",
  type: "Laptop",
  condition: "New",
  retailPrice: 250000,
  images: [{ url: "/images/products/rog.jpg", alt: "Front view", isPrimary: true }],
  specifications: {
    processor: "Intel Core i7-13650HX",
    ram: "16GB DDR5",
    storage: "1TB NVMe SSD",
  },
  featured: true,
};

function renderCard(product) {
  return render(
    <MemoryRouter>
      <ProductCard product={product} />
    </MemoryRouter>,
  );
}

describe("ProductCard", () => {
  it("displays the active sale price, regular price, discount, badges, highlights, and honest availability", () => {
    const product = normalizePublicProduct({
      ...BASE_RAW,
      salePrice: 200000,
      saleActive: true,
      discountPercent: 20,
      badges: ["Hot Deal", "New Arrival", "Arbitrary Badge"],
      highlights: ["RTX 4060 graphics", "165Hz display"],
    });

    const { container } = renderCard(product);
    const text = container.textContent;

    expect(screen.getByRole("img", { name: /ASUS ROG Strix G16/i })).toBeTruthy();
    expect(text).toContain("PKR");
    expect(text).toContain("200,000");
    expect(text).toContain("Was PKR ");
    expect(text).toContain("250,000");
    expect(text).toContain("-20%");
    expect(text).toContain("Save 20% — limited-time sale");
    expect(text).toContain("Hot Deal");
    expect(text).toContain("New Arrival");
    expect(text).not.toContain("Arbitrary Badge");
    expect(text).toContain("RTX 4060 graphics · 165Hz display");
    expect(text).toContain("Confirm availability on WhatsApp");

    const whatsappLink = screen.getByRole("link", { name: /Inquire Now/i });
    expect(whatsappLink.getAttribute("href")).toMatch(
      /^https:\/\/wa\.me\/\d+\?text=/,
    );
    expect(decodeURIComponent(whatsappLink.getAttribute("href"))).toContain(
      "ASUS ROG Strix G16",
    );
    expect(whatsappLink.getAttribute("target")).toBe("_blank");
  });

  it("shows only the regular price and no sale or badge chrome when no promotion is active", () => {
    const product = normalizePublicProduct({
      ...BASE_RAW,
      saleActive: false,
      salePrice: null,
      discountPercent: 0,
      badges: [],
      highlights: [],
    });

    const { container } = renderCard(product);
    const text = container.textContent;

    expect(text).toContain("PKR");
    expect(text).toContain("250,000");
    expect(text).not.toContain("Was PKR");
    expect(text).not.toContain("limited-time sale");
    expect(text).not.toContain("Hot Deal");
    expect(text).not.toContain("-20%");
    expect(text).toContain(
      "Intel Core i7-13650HX · 16GB DDR5 · 1TB NVMe SSD",
    );
    expect(text).toContain("Confirm availability on WhatsApp");
    expect(container.querySelector("s")).toBeNull();
  });
});
