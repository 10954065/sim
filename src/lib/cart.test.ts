import { describe, expect, it } from "vitest";
import {
  MAX_LINE_QUANTITY,
  cartCount,
  cartReducer,
  cartSubtotalCents,
  lineKey,
  parseStoredCart,
  type CartLine,
} from "./cart";

const hoodie = { productSlug: "heavyweight-hoodie", colorwayId: "bone", size: "M" };
const cargo = { productSlug: "utility-cargo", colorwayId: "stone", size: "L" };
const hoodieKey = "heavyweight-hoodie:bone:M";

function cartWith(...lines: CartLine[]): readonly CartLine[] {
  return Object.freeze(lines.map((line) => Object.freeze({ ...line })));
}

describe("lineKey", () => {
  it("combines product, colorway and size", () => {
    expect(lineKey(hoodie)).toBe(hoodieKey);
  });
});

describe("cartReducer: add", () => {
  it("adds a new line with quantity 1", () => {
    expect(cartReducer([], { type: "add", items: [hoodie] })).toEqual([
      { ...hoodie, quantity: 1 },
    ]);
  });

  it("increments an existing line instead of duplicating it", () => {
    const state = cartWith({ ...hoodie, quantity: 1 });
    expect(cartReducer(state, { type: "add", items: [hoodie] })).toEqual([
      { ...hoodie, quantity: 2 },
    ]);
  });

  it("treats another size as a separate line", () => {
    const state = cartWith({ ...hoodie, quantity: 1 });
    const next = cartReducer(state, { type: "add", items: [{ ...hoodie, size: "L" }] });
    expect(next).toHaveLength(2);
  });

  it("adds every piece of a look at once", () => {
    const next = cartReducer([], { type: "add", items: [hoodie, cargo] });
    expect(next.map(lineKey)).toEqual([hoodieKey, "utility-cargo:stone:L"]);
  });

  it("caps a line at the maximum quantity", () => {
    const state = cartWith({ ...hoodie, quantity: MAX_LINE_QUANTITY });
    expect(cartReducer(state, { type: "add", items: [hoodie] })[0].quantity).toBe(
      MAX_LINE_QUANTITY,
    );
  });

  it("never mutates the previous state", () => {
    const state = cartWith({ ...hoodie, quantity: 1 });
    const next = cartReducer(state, { type: "add", items: [hoodie] });
    expect(state[0].quantity).toBe(1);
    expect(next).not.toBe(state);
  });
});

describe("cartReducer: setQuantity", () => {
  const state = cartWith({ ...hoodie, quantity: 2 }, { ...cargo, quantity: 1 });

  it("updates the matching line only", () => {
    const next = cartReducer(state, { type: "setQuantity", key: hoodieKey, quantity: 5 });
    expect(next.map((line) => line.quantity)).toEqual([5, 1]);
  });

  it("removes the line when the quantity reaches zero", () => {
    const next = cartReducer(state, { type: "setQuantity", key: hoodieKey, quantity: 0 });
    expect(next.map(lineKey)).toEqual(["utility-cargo:stone:L"]);
  });

  it("clamps quantities above the maximum", () => {
    const next = cartReducer(state, { type: "setQuantity", key: hoodieKey, quantity: 99 });
    expect(next[0].quantity).toBe(MAX_LINE_QUANTITY);
  });

  it("floors fractional quantities", () => {
    const next = cartReducer(state, { type: "setQuantity", key: hoodieKey, quantity: 3.7 });
    expect(next[0].quantity).toBe(3);
  });

  it("ignores quantities that are not finite numbers", () => {
    expect(
      cartReducer(state, { type: "setQuantity", key: hoodieKey, quantity: Number.NaN }),
    ).toBe(state);
  });
});

describe("cartReducer: remove, clear and hydrate", () => {
  const state = cartWith({ ...hoodie, quantity: 2 }, { ...cargo, quantity: 1 });

  it("removes a line by key", () => {
    expect(cartReducer(state, { type: "remove", key: hoodieKey }).map(lineKey)).toEqual([
      "utility-cargo:stone:L",
    ]);
  });

  it("empties the bag", () => {
    expect(cartReducer(state, { type: "clear" })).toEqual([]);
  });

  it("replaces the bag with stored lines", () => {
    const stored = [{ ...cargo, quantity: 3 }];
    expect(cartReducer(state, { type: "hydrate", lines: stored })).toEqual(stored);
  });
});

describe("cart totals", () => {
  const state = cartWith({ ...hoodie, quantity: 2 }, { ...cargo, quantity: 1 });

  it("counts items across lines", () => {
    expect(cartCount(state)).toBe(3);
  });

  it("multiplies unit prices by quantity and skips unknown products", () => {
    const prices: Record<string, number> = { "heavyweight-hoodie": 8800 };
    expect(cartSubtotalCents(state, (slug) => prices[slug])).toBe(17600);
  });
});

describe("parseStoredCart", () => {
  const isKnown = (item: { productSlug: string }) => item.productSlug !== "retired-item";

  it("returns an empty bag for missing or malformed data", () => {
    expect(parseStoredCart(null, isKnown)).toEqual([]);
    expect(parseStoredCart("{not json", isKnown)).toEqual([]);
    expect(parseStoredCart('{"a":1}', isKnown)).toEqual([]);
  });

  it("keeps only well-formed lines that pass the validity check", () => {
    const raw = JSON.stringify([
      { ...hoodie, quantity: 1 },
      { ...hoodie, productSlug: "retired-item", quantity: 1 },
      { productSlug: "utility-cargo", quantity: 2 },
      "junk",
    ]);
    expect(parseStoredCart(raw, isKnown)).toEqual([{ ...hoodie, quantity: 1 }]);
  });

  it("clamps stored quantities into range and drops empty lines", () => {
    const raw = JSON.stringify([
      { ...hoodie, quantity: 500 },
      { ...cargo, quantity: 0 },
    ]);
    expect(parseStoredCart(raw, isKnown)).toEqual([{ ...hoodie, quantity: MAX_LINE_QUANTITY }]);
  });

  it("merges duplicate lines", () => {
    const raw = JSON.stringify([
      { ...hoodie, quantity: 2 },
      { ...hoodie, quantity: 3 },
    ]);
    expect(parseStoredCart(raw, isKnown)).toEqual([{ ...hoodie, quantity: 5 }]);
  });
});
