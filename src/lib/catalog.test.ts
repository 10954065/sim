import { describe, expect, it } from "vitest";
import {
  LOOKS,
  PRODUCTS,
  lookFrameSrc,
  productFrameSrc,
  type Look,
} from "@/data/catalog";
import {
  adjacentProducts,
  formatPrice,
  getColorway,
  getLook,
  getProduct,
  lookPricing,
  looksWithProduct,
  productPosition,
  resolveLook,
} from "./catalog";

const HEX = /^#[0-9a-f]{6}$/i;

describe("catalog data integrity", () => {
  it("has unique product slugs and look ids", () => {
    const slugs = PRODUCTS.map((p) => p.slug);
    const lookIds = LOOKS.map((l) => l.id);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(lookIds).size).toBe(lookIds.length);
  });

  it("gives every product valid colorways and at least one size", () => {
    for (const product of PRODUCTS) {
      expect(product.colorways.length).toBeGreaterThan(0);
      expect(product.sizes.length).toBeGreaterThan(0);
      expect(product.priceCents).toBeGreaterThan(0);
      for (const colorway of product.colorways) {
        expect(colorway.hex).toMatch(HEX);
        if (colorway.trimHex) expect(colorway.trimHex).toMatch(HEX);
      }
    }
  });

  it("references only existing products and colorways in every look", () => {
    for (const look of LOOKS) {
      expect(() => resolveLook(look)).not.toThrow();
    }
  });

  it("dresses every mannequin in exactly one top and one bottom", () => {
    for (const look of LOOKS) {
      const categories = resolveLook(look).map(({ product }) => product.category);
      expect(categories.filter((c) => c === "tops")).toHaveLength(1);
      expect(categories.filter((c) => c === "bottoms")).toHaveLength(1);
      expect(categories.filter((c) => c === "footwear").length).toBeLessThanOrEqual(1);
      expect(categories.filter((c) => c === "headwear").length).toBeLessThanOrEqual(1);
    }
  });
});

describe("lookups", () => {
  it("returns the product for a known slug", () => {
    expect(getProduct("heavyweight-hoodie")?.name).toBe("Heavyweight Hoodie");
  });

  it("returns undefined for an unknown slug", () => {
    expect(getProduct("does-not-exist")).toBeUndefined();
  });

  it("finds a colorway by id and returns undefined otherwise", () => {
    const hoodie = getProduct("heavyweight-hoodie");
    expect(hoodie).toBeDefined();
    expect(getColorway(hoodie!, "ember")?.name).toBe("Ember");
    expect(getColorway(hoodie!, "plaid")).toBeUndefined();
  });

  it("finds a look by id", () => {
    expect(getLook("look-01")?.name).toBe(LOOKS[0].name);
    expect(getLook("look-99")).toBeUndefined();
  });
});

describe("resolveLook", () => {
  it("pairs each piece with its product and colorway, in order", () => {
    const look = LOOKS[0];
    const resolved = resolveLook(look);
    expect(resolved.map(({ product }) => product.slug)).toEqual(
      look.pieces.map((piece) => piece.productSlug),
    );
    expect(resolved.map(({ colorway }) => colorway.id)).toEqual(
      look.pieces.map((piece) => piece.colorwayId),
    );
  });

  it("throws a descriptive error for a missing product", () => {
    const broken: Look = {
      ...LOOKS[0],
      pieces: [{ productSlug: "ghost-coat", colorwayId: "black" }],
    };
    expect(() => resolveLook(broken)).toThrow(/ghost-coat/);
  });

  it("throws a descriptive error for a missing colorway", () => {
    const broken: Look = {
      ...LOOKS[0],
      pieces: [{ productSlug: "heavyweight-hoodie", colorwayId: "plaid" }],
    };
    expect(() => resolveLook(broken)).toThrow(/plaid/);
  });
});

describe("lookPricing", () => {
  it("sums the pieces and applies the bundle discount, rounded to whole dollars", () => {
    const look: Look = {
      id: "test-look",
      name: "Test",
      note: "",
      pieces: [
        { productSlug: "heavyweight-hoodie", colorwayId: "bone" },
        { productSlug: "utility-cargo", colorwayId: "stone" },
        { productSlug: "court-sneaker", colorwayId: "white" },
      ],
    };
    // 88 + 96 + 120 = 304, minus 10% = 273.60, rounded to 274.
    expect(lookPricing(look)).toEqual({
      fullCents: 30400,
      bundleCents: 27400,
      savingsCents: 3000,
    });
  });
});

describe("formatPrice", () => {
  it("drops cents for whole-dollar amounts", () => {
    expect(formatPrice(8800)).toBe("$88");
  });

  it("keeps two decimals otherwise", () => {
    expect(formatPrice(27360)).toBe("$273.60");
  });

  it("adds thousands separators", () => {
    expect(formatPrice(123400)).toBe("$1,234");
  });
});

describe("productPosition and adjacentProducts", () => {
  it("returns a 1-based position and the total", () => {
    expect(productPosition(PRODUCTS[1].slug)).toEqual({
      position: 2,
      total: PRODUCTS.length,
    });
  });

  it("returns undefined for an unknown slug", () => {
    expect(productPosition("nope")).toBeUndefined();
  });

  it("wraps around at both ends of the catalog", () => {
    const first = PRODUCTS[0];
    const last = PRODUCTS[PRODUCTS.length - 1];
    expect(adjacentProducts(first.slug).previous.slug).toBe(last.slug);
    expect(adjacentProducts(last.slug).next.slug).toBe(first.slug);
    expect(adjacentProducts(first.slug).next.slug).toBe(PRODUCTS[1].slug);
  });
});

describe("looksWithProduct", () => {
  it("lists every look that includes the product", () => {
    const looks = looksWithProduct("court-sneaker");
    expect(looks.length).toBeGreaterThan(0);
    for (const look of looks) {
      expect(look.pieces.some((p) => p.productSlug === "court-sneaker")).toBe(true);
    }
  });

  it("returns an empty list for an unknown product", () => {
    expect(looksWithProduct("nope")).toEqual([]);
  });
});

describe("frame paths", () => {
  it("zero-pads frame numbers", () => {
    expect(lookFrameSrc("look-01", 3)).toBe("/renders/looks/look-01/03.webp");
    expect(productFrameSrc("rib-beanie", "rust", 12)).toBe(
      "/renders/products/rib-beanie/rust/12.webp",
    );
  });

  it("wraps frame numbers outside the sequence", () => {
    expect(lookFrameSrc("look-01", 24)).toBe("/renders/looks/look-01/00.webp");
    expect(lookFrameSrc("look-01", -1)).toBe("/renders/looks/look-01/23.webp");
  });
});
