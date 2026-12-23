import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/productService", () => ({
  fetchFeaturedProducts: vi.fn(),
}));

import FeaturedProducts from "./FeaturedProducts";
import { normalizePublicProduct } from "../../services/adapters";
import { fetchFeaturedProducts } from "../../services/productService";

function product(overrides) {
  return normalizePublicProduct({
    id: overrides.id,
    name: overrides.name,
    slug: overrides.slug,
    sku: "SKU-1",
    brand: "ASUS",
    type: overrides.type || "Laptop",
    condition: "New",
    retailPrice: 250000,
    images: [{ url: "/images/product.jpg", isPrimary: true }],
    specifications: { processor: "Core i7" },
    ...overrides,
  });
}

let consoleErrorSpy;

beforeEach(() => {
  fetchFeaturedProducts.mockReset();
  // ProductCard renders links and images; silence only expected React Router warnings.
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleErrorSpy.mockRestore();
});

function renderSection() {
  return render(
    <MemoryRouter>
      <FeaturedProducts />
    </MemoryRouter>,
  );
}

describe("FeaturedProducts", () => {
  it("shows a graceful empty state when no products are featured", async () => {
    fetchFeaturedProducts.mockResolvedValue([]);
    renderSection();

    expect(await screen.findByText("No featured products yet")).toBeTruthy();
    expect(screen.getByText(/Browse the full catalogue/i)).toBeTruthy();
    expect(fetchFeaturedProducts).toHaveBeenCalledWith(12);
  });

  it("keeps category tabs working for laptop and accessory featured picks", async () => {
    const laptop = product({
      id: "prod-laptop",
      name: "ASUS ROG Strix G16",
      slug: "asus-rog-strix-g16",
      type: "Laptop",
    });
    const accessory = product({
      id: "prod-acc",
      name: "USB-C Docking Station",
      slug: "usb-c-docking-station",
      type: "Accessory",
      specifications: { additional: [{ label: "Ports", value: "HDMI" }] },
    });
    fetchFeaturedProducts.mockResolvedValue([laptop, accessory]);
    renderSection();

    expect(await screen.findByText("ASUS ROG Strix G16")).toBeTruthy();
    expect(screen.getByText("USB-C Docking Station")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Accessories" }));
    expect(screen.getByText("USB-C Docking Station")).toBeTruthy();
    expect(screen.queryByText("ASUS ROG Strix G16")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Laptops" }));
    expect(screen.getByText("ASUS ROG Strix G16")).toBeTruthy();
    expect(screen.queryByText("USB-C Docking Station")).toBeNull();
  });

  it("shows an empty tab message when the selected type has no featured products", async () => {
    fetchFeaturedProducts.mockResolvedValue([
      product({
        id: "prod-laptop",
        name: "ASUS ROG Strix G16",
        slug: "asus-rog-strix-g16",
        type: "Laptop",
      }),
    ]);
    renderSection();

    expect(await screen.findByText("ASUS ROG Strix G16")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Accessories" }));
    expect(
      screen.getByText("No featured accessories right now"),
    ).toBeTruthy();
  });

  it("shows an error state and retries on demand", async () => {
    fetchFeaturedProducts
      .mockRejectedValueOnce(new Error("Network down"))
      .mockResolvedValueOnce([]);
    renderSection();

    expect(
      await screen.findByText("Featured products could not be loaded"),
    ).toBeTruthy();
    expect(screen.getByText("Network down")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    expect(await screen.findByText("No featured products yet")).toBeTruthy();
    expect(fetchFeaturedProducts).toHaveBeenCalledTimes(2);
  });
});
