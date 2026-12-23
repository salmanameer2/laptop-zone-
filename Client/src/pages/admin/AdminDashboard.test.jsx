import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchAdminProducts: vi.fn(),
  fetchAdminInquiries: vi.fn(),
  fetchAllInventory: vi.fn(),
  fetchAdminCategories: vi.fn(),
}));

vi.mock("../../services/productService", () => ({
  fetchAdminProducts: mocks.fetchAdminProducts,
}));

vi.mock("../../services/inquiryService", () => ({
  fetchAdminInquiries: mocks.fetchAdminInquiries,
}));

vi.mock("../../services/inventoryService", () => ({
  fetchAllInventory: mocks.fetchAllInventory,
}));

vi.mock("../../services/categoryService", () => ({
  fetchAdminCategories: mocks.fetchAdminCategories,
}));

import AdminDashboard from "./AdminDashboard";

beforeEach(() => {
  mocks.fetchAdminProducts.mockReset();
  mocks.fetchAdminInquiries.mockReset();
  mocks.fetchAllInventory.mockReset();
  mocks.fetchAdminCategories.mockReset();

  mocks.fetchAdminProducts.mockImplementation(async (params = {}) => {
    let total = 12;
    if (params.featured === true && params.status === "active") total = 4;
    else if (params.status === "active") total = 10;
    return {
      items: [],
      pagination: { page: 1, limit: params.limit || 1, total, totalPages: 1 },
    };
  });

  mocks.fetchAdminInquiries.mockImplementation(async (params = {}) => {
    let total = 14;
    if (params.type === "wholesale") total = 3;
    else if (params.type === "product") total = 6;
    else if (params.type === "general") total = 5;
    else if (params.status === "new") total = 2;
    else if (params.read === "unread") total = 4;
    return {
      items: [],
      pagination: { page: 1, limit: params.limit || 1, total, totalPages: 1 },
    };
  });

  mocks.fetchAllInventory.mockResolvedValue({
    items: [
      {
        id: "inv-low",
        stockLevel: "low",
        quantity: 2,
        stockValue: 100000,
        product: { id: "p1", name: "Low Stock Laptop", sku: "LZ-LOW" },
      },
      {
        id: "inv-out",
        stockLevel: "out",
        quantity: 0,
        stockValue: 0,
        product: { id: "p2", name: "Sold Out Laptop", sku: "LZ-OUT" },
      },
      {
        id: "inv-in",
        stockLevel: "in",
        quantity: 8,
        stockValue: 400000,
        product: { id: "p3", name: "Healthy Laptop", sku: "LZ-IN" },
      },
    ],
  });

  mocks.fetchAdminCategories.mockResolvedValue([]);
});

function renderDashboard() {
  return render(
    <MemoryRouter>
      <AdminDashboard />
    </MemoryRouter>,
  );
}

function statCard(label) {
  const labelNode = screen.getByText(label);
  const card = labelNode.closest("a") || labelNode.closest("div");
  return card;
}

describe("AdminDashboard", () => {
  it("shows live product, stock, and inquiry counts including featured and wholesale", async () => {
    renderDashboard();

    expect(await screen.findByText("Featured Products")).toBeTruthy();

    expect(statCard("Total Products").textContent).toContain("12");
    expect(statCard("Active Products").textContent).toContain("10");
    expect(statCard("Featured Products").textContent).toContain("4");
    expect(statCard("Low Stock").textContent).toContain("1");
    expect(statCard("Out of Stock").textContent).toContain("1");
    expect(statCard("Total Inquiries").textContent).toContain("14");
    expect(statCard("New Inquiries").textContent).toContain("2");

    // The inquiry type donut exposes the wholesale count from the API.
    expect(
      screen.getByRole("img", { name: /Product 6, Wholesale 3, General 5/i }),
    ).toBeTruthy();

    // Featured and stock cards link to their management views.
    expect(statCard("Featured Products").getAttribute("href")).toBe(
      "/admin/products",
    );
    expect(statCard("Low Stock").getAttribute("href")).toBe("/admin/inventory");
    expect(statCard("New Inquiries").getAttribute("href")).toBe(
      "/admin/inquiries",
    );

    expect(mocks.fetchAdminProducts).toHaveBeenCalledWith({
      status: "active",
      featured: true,
      page: 1,
      limit: 1,
    });
  });
});
