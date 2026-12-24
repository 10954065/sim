import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOOKS, PRODUCTS } from "@/data/catalog";
import { Footer } from "./footer";
import { Header } from "./header";
import { Providers } from "./providers";

describe("Header", () => {
  it("links to the lineup, the shop and the bag", () => {
    render(
      <Providers>
        <Header />
      </Providers>,
    );
    expect(screen.getByRole("link", { name: "Lineup" })).toHaveAttribute("href", "/#lineup");
    expect(screen.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/shop");
    expect(screen.getByRole("button", { name: "Open bag, 0 items" })).toBeInTheDocument();
  });

  it("gains a solid background once the page scrolls", () => {
    render(
      <Providers>
        <Header />
      </Providers>,
    );
    const header = screen.getByRole("banner");
    expect(header.className).toContain("border-transparent");
    Object.defineProperty(window, "scrollY", { value: 200, configurable: true });
    fireEvent.scroll(window);
    expect(header.className).toContain("backdrop-blur-xl");
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });
});

describe("Footer", () => {
  it("credits every photographer once", () => {
    render(<Footer />);
    const productCredits = PRODUCTS.flatMap((product) => [product.photos.front.credit, product.photos.back?.credit]);
    const names = new Set([
      ...LOOKS.map((look) => look.photo.credit.photographer),
      ...productCredits.flatMap((credit) => (credit ? [credit.photographer] : [])),
    ]);
    for (const name of names) {
      expect(screen.getAllByRole("link", { name })).toHaveLength(1);
    }
  });
});
