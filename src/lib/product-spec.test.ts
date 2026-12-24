import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseProductSpec } from "./product-spec";

const valid = {
  name: "Everyday Tee",
  category: "tops",
  type: "tees",
  price: 32,
  description: "A soft jersey tee.",
  colors: [
    { name: "Sage Green", hex: "#8FA08A" },
    { name: "Ink", hex: "#1d2433" },
  ],
  photos: { front: "front.jpg", back: "pexels:11671964" },
  credit: { photographer: "Someone", site: "Pexels", url: "https://www.pexels.com/photo/11671964/" },
};

describe("parseProductSpec", () => {
  it("turns a valid spec into a product", () => {
    const product = parseProductSpec(valid, "everyday-tee");
    expect(product).toMatchObject({
      slug: "everyday-tee",
      category: "tops",
      type: "tees",
      priceCents: 3200,
      recolor: true,
      hanger: true,
    });
    expect(product.colorways).toEqual([
      { id: "sage-green", name: "Sage Green", hex: "#8fa08a" },
      { id: "ink", name: "Ink", hex: "#1d2433" },
    ]);
  });

  it("resolves folder photos and keeps remote ones, with the credit attached", () => {
    const { photos } = parseProductSpec(valid, "everyday-tee");
    expect(photos.front.source).toBe("products/everyday-tee/front.jpg");
    expect(photos.back?.source).toBe("pexels:11671964");
    expect(photos.front.credit?.photographer).toBe("Someone");
  });

  it("fills in default sizes and details", () => {
    const product = parseProductSpec({ ...valid, category: "bottoms", type: "trousers", photos: { front: "front.png" } }, "plain-pant");
    expect(product.sizes.map((size) => size.label)).toEqual(["28", "30", "32", "34"]);
    expect(product.details).toEqual([]);
    expect(product.photos.back).toBeUndefined();
  });

  it("accepts dresses, with letter sizes by default", () => {
    const product = parseProductSpec({ ...valid, category: "dresses", type: "evening-dresses" }, "slip-dress");
    expect(product.category).toBe("dresses");
    expect(product.sizes.map((size) => size.label)).toEqual(["XS", "S", "M", "L"]);
  });

  it("keeps photo colors and hides the drawn hanger when asked", () => {
    const product = parseProductSpec({ ...valid, recolor: false, hanger: false }, "printed-tee");
    expect(product.recolor).toBe(false);
    expect(product.hanger).toBe(false);
  });

  it("lets one photo credit its own photographer", () => {
    const back = { photo: "back.jpg", credit: { photographer: "Another", site: "Unsplash", url: "https://unsplash.com/photos/abcdef" } };
    const { photos } = parseProductSpec({ ...valid, photos: { front: "front.jpg", back } }, "everyday-tee");
    expect(photos.front.credit?.photographer).toBe("Someone");
    expect(photos.back).toMatchObject({ source: "products/everyday-tee/back.jpg", credit: { photographer: "Another", site: "Unsplash" } });
    const badBack = { photo: "back.jpg", credit: { photographer: "A", site: "Flickr", url: "https://x" } };
    expect(() => parseProductSpec({ ...valid, photos: { front: "front.jpg", back: badBack } }, "a-b")).toThrow(/photos\.back\.credit\.site/);
  });

  it("keeps how far the piece hangs, in whole cm, and leaves it out when not given", () => {
    expect(parseProductSpec({ ...valid, length: 36.4 }, "denim-short").length).toBe(36);
    expect(parseProductSpec(valid, "everyday-tee")).not.toHaveProperty("length");
    expect(() => parseProductSpec({ ...valid, length: 5 }, "a-b")).toThrow(/"length"/);
    expect(() => parseProductSpec({ ...valid, length: "long" }, "a-b")).toThrow(/"length"/);
  });

  it("needs a type that belongs to the category, naming the ones that do", () => {
    expect(() => parseProductSpec({ ...valid, type: undefined }, "everyday-tee")).toThrow(/"type" must be one of "tees", "shirts", "knitwear", "jackets" for tops/);
    expect(() => parseProductSpec({ ...valid, type: "jeans" }, "everyday-tee")).toThrow(/"type"/);
    expect(parseProductSpec({ ...valid, category: "bottoms", type: "jeans" }, "straight-jean").type).toBe("jeans");
  });

  it("lists every problem at once", () => {
    const attempt = () =>
      parseProductSpec({ name: "", category: "hats", price: -1, colors: [{ name: "Red", hex: "red" }], photos: {} }, "bad-one");
    for (const field of [/"name"/, /"category"/, /"price"/, /colors\[0\]/, /photos\.front/]) expect(attempt).toThrow(field);
  });

  it("refuses photo paths that leave the product folder", () => {
    expect(() => parseProductSpec({ ...valid, photos: { front: "../../secret.jpg" } }, "everyday-tee")).toThrow(/photos\.front/);
    expect(() => parseProductSpec({ ...valid, photos: { front: "C:/x.jpg" } }, "everyday-tee")).toThrow(/photos\.front/);
  });

  it("refuses unsafe folder names, non-objects, bad credits and bad flags", () => {
    expect(() => parseProductSpec(valid, "Bad Name")).toThrow(/folder names/);
    expect(() => parseProductSpec([], "everyday-tee")).toThrow(/JSON object/);
    expect(() => parseProductSpec({ ...valid, credit: { photographer: "A", site: "Flickr", url: "http://x" } }, "a-b")).toThrow(/credit\.site/);
    expect(() => parseProductSpec({ ...valid, recolor: "yes" }, "a-b")).toThrow(/"recolor"/);
  });

  it("accepts the template in products/_template", () => {
    const template = JSON.parse(readFileSync("products/_template/product.json", "utf8"));
    const product = parseProductSpec(template, "linen-overshirt");
    expect(product.type).toBe("tees");
    expect(product.photos.front.source).toBe("products/linen-overshirt/front.jpg");
    expect(product.photos.back?.source).toBe("products/linen-overshirt/back.jpg");
  });
});
