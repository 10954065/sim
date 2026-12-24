import { describe, expect, it } from "vitest";
import { LOOKS, PRODUCTS, type Look } from "@/data/catalog";
import {
  adjacentProducts,
  formatPrice,
  getColorway,
  getGarmentImage,
  getLook,
  hasBackView,
  productPhotoCredits,
  getModelImage,
  getProduct,
  lookTotalCents,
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

  it("gives every product a price, sizes and well-formed colorways", () => {
    for (const product of PRODUCTS) {
      expect(product.priceCents).toBeGreaterThan(0);
      expect(product.sizes.length).toBeGreaterThan(0);
      expect(product.colorways.length).toBeGreaterThan(0);
      for (const colorway of product.colorways) {
        expect(colorway.hex).toMatch(HEX);
      }
    }
  });

  it("takes every garment photo from a known source", () => {
    for (const product of PRODUCTS) {
      for (const photo of [product.photos.front, product.photos.back]) {
        if (!photo) continue;
        if (photo.source.startsWith("look:")) {
          expect(getLook(photo.source.slice(5)), product.slug).toBeDefined();
        } else {
          expect(photo.source).toMatch(/^(pexels|unsplash):/);
          expect(photo.credit?.photographer.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("references only existing products and colorways in every look", () => {
    for (const look of LOOKS) {
      expect(() => resolveLook(look)).not.toThrow();
    }
  });

  it("dresses every model in exactly one top and one bottom", () => {
    for (const look of LOOKS) {
      const categories = resolveLook(look).map(({ product }) => product.category);
      expect(categories.filter((c) => c === "tops")).toHaveLength(1);
      expect(categories.filter((c) => c === "bottoms")).toHaveLength(1);
    }
  });

  it("credits the photographer of every model photo", () => {
    for (const look of LOOKS) {
      expect(look.photo.credit.photographer.length).toBeGreaterThan(0);
      expect(look.photo.credit.photoUrl).toMatch(/^https:\/\/unsplash\.com\/photos\//);
    }
  });
});

describe("lookups", () => {
  it("returns the product for a known slug", () => {
    expect(getProduct("fleece-hoodie")?.name).toBe("Fleece Hoodie");
  });

  it("returns undefined for an unknown slug", () => {
    expect(getProduct("does-not-exist")).toBeUndefined();
  });

  it("finds a colorway by id and returns undefined otherwise", () => {
    const tee = getProduct("heavy-tee");
    expect(tee).toBeDefined();
    expect(getColorway(tee!, "olive")?.name).toBe("Olive");
    expect(getColorway(tee!, "plaid")).toBeUndefined();
  });

  it("finds a look by id", () => {
    expect(getLook(LOOKS[0].id)?.name).toBe(LOOKS[0].name);
    expect(getLook("look-99")).toBeUndefined();
  });
});

describe("getModelImage", () => {
  it("returns the cut-out image and its size for every look", () => {
    for (const look of LOOKS) {
      const image = getModelImage(look.id);
      expect(image.src).toBe(`/models/${look.id}.webp`);
      expect(image.width).toBeGreaterThan(0);
      expect(image.height).toBeGreaterThan(image.width);
    }
  });

  it("throws for a look without a cut-out", () => {
    expect(() => getModelImage("look-99")).toThrow(/look-99/);
  });
});

describe("getGarmentImage", () => {
  it("has a neutral front cut-out with a hang point for every product", () => {
    for (const product of PRODUCTS) {
      const image = getGarmentImage(product.slug);
      expect(image.src).toBe(`/garments/${product.slug}-front.webp`);
      expect(image.width).toBeGreaterThan(0);
      for (const value of [image.hang.x, image.hang.y, image.hang.span]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it("has a back view exactly when the product has a back photo", () => {
    for (const product of PRODUCTS) {
      expect(hasBackView(product.slug), product.slug).toBe(product.photos.back !== undefined);
      if (product.photos.back) expect(getGarmentImage(product.slug, "back").src).toContain("-back.webp");
    }
  });

  it("throws for a product without a cut-out", () => {
    expect(() => getGarmentImage("nope")).toThrow(/nope/);
    expect(() => getGarmentImage("bike-short", "back")).toThrow(/back/);
  });

  it("credits the photographers of a product's photos", () => {
    expect(productPhotoCredits(getProduct("fleece-hoodie")!).map((c) => c.photographer)).toEqual(["MART PRODUCTION"]);
    expect(productPhotoCredits(getProduct("bike-short")!)[0].site).toBe("Unsplash");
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
    const broken: Look = { ...LOOKS[0], pieces: [{ productSlug: "ghost-coat", colorwayId: "black" }] };
    expect(() => resolveLook(broken)).toThrow(/ghost-coat/);
  });

  it("throws a descriptive error for a missing colorway", () => {
    const broken: Look = { ...LOOKS[0], pieces: [{ productSlug: "heavy-tee", colorwayId: "plaid" }] };
    expect(() => resolveLook(broken)).toThrow(/plaid/);
  });
});

describe("lookTotalCents", () => {
  it("adds up the price of every piece", () => {
    const look: Look = {
      ...LOOKS[0],
      pieces: [
        { productSlug: "heavy-tee", colorwayId: "black" },
        { productSlug: "straight-jeans", colorwayId: "black" },
      ],
    };
    expect(lookTotalCents(look)).toBe(3800 + 9800);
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
    expect(productPosition(PRODUCTS[1].slug)).toEqual({ position: 2, total: PRODUCTS.length });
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
    const looks = looksWithProduct("heavy-tee");
    expect(looks.length).toBeGreaterThan(1);
    for (const look of looks) {
      expect(look.pieces.some((p) => p.productSlug === "heavy-tee")).toBe(true);
    }
  });

  it("returns an empty list for an unknown product", () => {
    expect(looksWithProduct("nope")).toEqual([]);
  });
});
