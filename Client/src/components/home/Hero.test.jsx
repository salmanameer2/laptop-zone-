import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Hero from "./Hero";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Hero", () => {
  it("renders the original static hero without calling a hero configuration API", () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected network request"));

    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>,
    );

    expect(screen.getByText("Power your ideas. Anywhere.")).toBeTruthy();
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toContain("Latest Laptops");
    expect(heading.textContent).toContain("for a Smarter");
    expect(heading.textContent).toContain("Tomorrow");
    expect(
      screen.getByText(/High-performance laptops for work, study, gaming/),
    ).toBeTruthy();

    expect(
      screen.getByAltText(
        "A colourful modern laptop ready for work, study and gaming",
      ),
    ).toBeTruthy();

    const shopLink = screen.getByRole("link", { name: /Shop Laptops/i });
    expect(shopLink.getAttribute("href")).toBe("/laptops");
    const wholesaleLink = screen.getByRole("link", {
      name: /Wholesale Inquiry/i,
    });
    expect(wholesaleLink.getAttribute("href")).toBe("/contact");

    expect(screen.getByText("Free Delivery")).toBeTruthy();
    expect(screen.getByText("100% Genuine")).toBeTruthy();
    expect(screen.getByText("Easy Installments")).toBeTruthy();
    expect(screen.getByText("Expert Support")).toBeTruthy();

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
