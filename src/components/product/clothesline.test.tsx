import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PRODUCTS } from "@/data/catalog";
import { formatPrice } from "@/lib/catalog";
import { Clothesline } from "./clothesline";
import { GarmentImage } from "./garment-image";
import { hangerKindFor } from "./hanging-garment";

describe("Clothesline", () => {
  it("hangs every product as a link to its page, named with its price", () => {
    render(<Clothesline products={PRODUCTS} label="Every piece" />);
    for (const product of PRODUCTS) {
      const link = screen.getByRole("link", { name: `${product.name}, ${formatPrice(product.priceCents)}` });
      expect(link).toHaveAttribute("href", `/product/${product.slug}`);
    }
  });

  it("scrolls a page at a time with the arrow buttons", async () => {
    render(<Clothesline products={PRODUCTS} label="Every piece" />);
    const scrollBy = vi.fn();
    Element.prototype.scrollBy = scrollBy;
    await userEvent.click(screen.getByRole("button", { name: "Scroll Every piece right" }));
    await userEvent.click(screen.getByRole("button", { name: "Scroll Every piece left" }));
    expect(scrollBy).toHaveBeenCalledTimes(2);
    expect(scrollBy.mock.calls[0][0].left).toBeGreaterThanOrEqual(0);
    expect(scrollBy.mock.calls[1][0].left).toBeLessThanOrEqual(0);
  });

  it("swallows the click that ends a mouse drag", () => {
    render(<Clothesline products={PRODUCTS} label="Every piece" />);
    const firstLink = screen.getAllByRole("link")[0];
    const rail = firstLink.closest("ul")!.parentElement!;
    const onClick = vi.fn();
    firstLink.addEventListener("click", onClick);

    fireEvent.pointerDown(rail, { pointerType: "mouse", button: 0, clientX: 300 });
    fireEvent.pointerMove(rail, { pointerType: "mouse", clientX: 200 });
    fireEvent.pointerUp(rail, { pointerType: "mouse", clientX: 200 });
    fireEvent.click(firstLink);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("hangerKindFor", () => {
  const product = PRODUCTS[0];

  it("hangs tops and dresses from the shoulders and bottoms from clips", () => {
    expect(hangerKindFor({ ...product, category: "tops" })).toBe("shoulder");
    expect(hangerKindFor({ ...product, category: "dresses" })).toBe("shoulder");
    expect(hangerKindFor({ ...product, category: "bottoms" })).toBe("clip");
  });

  it("draws no hanger when the photo shows the garment on its own", () => {
    expect(hangerKindFor({ ...product, category: "dresses", hanger: false })).toBe("own");
    expect(hangerKindFor({ ...product, category: "bottoms", hanger: false })).toBe("own");
  });
});

describe("GarmentImage", () => {
  it("tints the neutral garment with the colorway color", () => {
    render(<GarmentImage productSlug="heavy-tee" hex="#5d5a3c" alt="Olive tee" sizes="200px" />);
    expect(screen.getByRole("img", { name: "Olive tee" })).toBeInTheDocument();
    expect(screen.getByTestId("garment-tint")).toHaveStyle({ backgroundColor: "#5d5a3c" });
  });
});
