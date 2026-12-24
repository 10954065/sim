import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PRODUCTS } from "@/data/catalog";
import { formatPrice, getGarmentImage, getProduct, hangingLengthCm } from "@/lib/catalog";
import { Clothesline, itemWidth } from "./clothesline";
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

  it("sorts the rail into sections, each hung behind a divider naming it", () => {
    render(<Clothesline products={PRODUCTS} label="Every piece" />);
    const jeans = screen.getByRole("list", { name: "Jeans" });
    const names = within(jeans)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(names).toEqual(["/product/indigo-straight-jean", "/product/light-wash-jean"]);
    const divider = jeans.previousElementSibling as HTMLElement;
    expect(divider).toHaveAttribute("aria-hidden", "true");
    expect(divider).toHaveTextContent(/Jeans\s*2 pieces/);
  });

  it("names a single piece in its divider", () => {
    render(<Clothesline products={[getProduct("linen-blazer")!]} label="Jackets" />);
    expect(screen.getByRole("list", { name: "Jackets" }).previousElementSibling).toHaveTextContent("1 piece");
  });

  it("slides the rail to a section from its link", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();
    Element.prototype.scrollTo = scrollTo;
    render(<Clothesline products={PRODUCTS} label="Every piece" hasSectionLinks />);
    const sections = screen.getByRole("navigation", { name: "Every piece sections" });
    await user.click(within(sections).getByRole("button", { name: "Jeans 2" }));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: expect.any(Number) }));
  });

  it("leaves the section links out unless asked", () => {
    render(<Clothesline products={PRODUCTS} label="Every piece" />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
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
    const rail = firstLink.closest("[data-section]")!.parentElement!.parentElement!;
    const onClick = vi.fn();
    firstLink.addEventListener("click", onClick);

    fireEvent.pointerDown(rail, { pointerType: "mouse", button: 0, clientX: 300 });
    fireEvent.pointerMove(rail, { pointerType: "mouse", clientX: 200 });
    fireEvent.pointerUp(rail, { pointerType: "mouse", clientX: 200 });
    fireEvent.click(firstLink);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("itemWidth", () => {
  /** How far a piece hangs below its hanger on the rail, in px at line scale 1. */
  const hangingPx = (slug: string): number => {
    const image = getGarmentImage(slug);
    return ((itemWidth(getProduct(slug)!) * image.height) / image.width) * (1 - image.hang.y);
  };

  it("draws every piece as long as it really hangs", () => {
    for (const product of PRODUCTS) {
      const ratio = hangingPx(product.slug) / hangingLengthCm(product);
      expect(ratio, product.slug).toBeCloseTo(3.5, 1);
    }
  });

  it("hangs shorts well above full-length trousers", () => {
    expect(hangingPx("ripped-denim-short")).toBeLessThan(hangingPx("bow-hem-trouser") / 2);
  });
});

describe("hangerKindFor", () => {
  const product = { ...PRODUCTS[0], hanger: true };

  it("hangs tops and dresses from the shoulders and bottoms from clips", () => {
    expect(hangerKindFor({ ...product, category: "tops" })).toBe("shoulder");
    expect(hangerKindFor({ ...product, category: "dresses" })).toBe("shoulder");
    expect(hangerKindFor({ ...product, category: "bottoms" })).toBe("clip");
  });

  it("draws no hanger when the photo shows the garment on its own", () => {
    expect(hangerKindFor({ ...product, category: "dresses", hanger: false })).toBe("own");
    expect(hangerKindFor({ ...product, category: "bottoms", hanger: false })).toBe("own");
  });

  it("clips bottoms across the waistband, not by a tie or a tilted corner", () => {
    const clipped = PRODUCTS.filter((piece) => hangerKindFor(piece) === "clip");
    expect(clipped.length).toBeGreaterThan(0);
    for (const piece of clipped) expect(getGarmentImage(piece.slug).hang.span, piece.slug).toBeGreaterThan(0.3);
  });
});

describe("GarmentImage", () => {
  it("tints the neutral garment with the colorway color", () => {
    render(<GarmentImage productSlug="everyday-tee" hex="#a9c2dc" alt="Sky tee" sizes="200px" />);
    expect(screen.getByRole("img", { name: "Sky tee" })).toBeInTheDocument();
    expect(screen.getByTestId("garment-tint")).toHaveStyle({ backgroundColor: "#a9c2dc" });
  });

  it("keeps the photo's own colors for prints", () => {
    render(<GarmentImage productSlug="doodle-print-tee" hex="#5b7fa6" alt="Doodle tee" sizes="200px" />);
    expect(screen.getByRole("img", { name: "Doodle tee" })).toBeInTheDocument();
    expect(screen.queryByTestId("garment-tint")).not.toBeInTheDocument();
  });
});
