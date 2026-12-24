import { describe, expect, it } from "vitest";
import { CATEGORIES, GARMENT_TYPES, LOOKS, PRODUCTS } from "@/data/catalog";
import {
  adjacentProducts,
  formatPrice,
  garmentTypeLabel,
  getColorway,
  getGarmentImage,
  getLook,
  getModelImage,
  getProduct,
  hangingLengthCm,
  hasBackView,
  productPhotoCredits,
  productPosition,
  railSections,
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

  it("takes every garment photo from a stock site or the product's own folder, credited", () => {
    for (const product of PRODUCTS) {
      for (const photo of [product.photos.front, product.photos.back]) {
        if (!photo) continue;
        expect(photo.source, product.slug).toMatch(/^(?:(?:pexels|unsplash):|products\/[a-z0-9-]+\/)/);
        expect(photo.credit?.photographer.length, product.slug).toBeGreaterThan(0);
      }
    }
  });

  it("stocks every rail", () => {
    for (const category of ["dresses", "tops", "bottoms"] as const) {
      expect(PRODUCTS.filter((product) => product.category === category).length, category).toBeGreaterThan(2);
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
    expect(getProduct("linen-blazer")?.name).toBe("Linen Blazer");
  });

  it("returns undefined for an unknown slug", () => {
    expect(getProduct("does-not-exist")).toBeUndefined();
  });

  it("finds a colorway by id and returns undefined otherwise", () => {
    const tee = getProduct("everyday-tee");
    expect(tee).toBeDefined();
    expect(getColorway(tee!, "sky")?.name).toBe("Sky");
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
    expect(() => getGarmentImage("boxy-black-tee", "back")).toThrow(/back/);
  });

  it("credits each photographer of a product's photos once", () => {
    const blazer = getProduct("linen-blazer")!;
    expect(productPhotoCredits(blazer).map((c) => c.photographer)).toEqual(["Alexander Mass"]);
    const turned = { ...blazer, photos: { front: blazer.photos.front, back: blazer.photos.front } };
    expect(productPhotoCredits(turned)).toHaveLength(1);
  });

  it("credits a back photo taken by someone else as well", () => {
    const tee = getProduct("everyday-tee")!;
    expect(productPhotoCredits(tee).map((c) => c.photographer)).toEqual(["Mr. Mockup", "mockupbee"]);
  });
});

describe("rail sections", () => {
  it("files every product under a type of its own category", () => {
    for (const product of PRODUCTS) {
      const type = GARMENT_TYPES.find((entry) => entry.id === product.type);
      expect(type?.category, product.slug).toBe(product.category);
    }
  });

  it("groups pieces by type in the order the sections hang, leaving out empty ones", () => {
    const pieces = ["ripped-denim-short", "light-wash-jean", "peacock-satin-skirt", "indigo-straight-jean"].map(
      (slug) => getProduct(slug)!,
    );
    const sections = railSections(pieces);
    expect(sections.map((section) => section.type.label)).toEqual(["Jeans", "Skirts", "Shorts"]);
    expect(sections[0].products.map((product) => product.slug)).toEqual(["light-wash-jean", "indigo-straight-jean"]);
  });

  it("lists the sections rail by rail, in the order the rails hang", () => {
    const rails = GARMENT_TYPES.map((type) => type.category).filter((rail, i, all) => i === 0 || all[i - 1] !== rail);
    expect(rails).toEqual(CATEGORIES.map((category) => category.id));
  });

  it("keeps the whole catalog in the order it hangs, so paging through pieces follows the rails", () => {
    expect(railSections(PRODUCTS).flatMap((section) => section.products)).toEqual(PRODUCTS);
  });

  it("keeps every product when sorting the whole collection", () => {
    const sections = railSections(PRODUCTS);
    expect(sections.flatMap((section) => section.products)).toHaveLength(PRODUCTS.length);
    expect(sections[0].type.id).toBe("day-dresses");
  });

  it("names each section", () => {
    expect(garmentTypeLabel("evening-dresses")).toBe("Evening dresses");
    expect(garmentTypeLabel("tees")).toBe("T-shirts");
  });
});

describe("hangingLengthCm", () => {
  it("uses the length a product gives", () => {
    expect(hangingLengthCm(getProduct("ripped-denim-short")!)).toBe(36);
  });

  it("falls back to a length for the category", () => {
    const dress = { ...getProduct("red-bloom-dress")!, length: undefined };
    const top = { ...getProduct("everyday-tee")!, length: undefined };
    expect(hangingLengthCm(dress)).toBeGreaterThan(hangingLengthCm(top));
  });

  it("hangs shorts higher than full-length trousers", () => {
    expect(hangingLengthCm(getProduct("ripped-denim-short")!)).toBeLessThan(
      hangingLengthCm(getProduct("bow-hem-trouser")!),
    );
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
