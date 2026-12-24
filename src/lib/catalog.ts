import {
  BUNDLE_DISCOUNT,
  LOOKS,
  PRODUCTS,
  type Colorway,
  type Look,
  type Product,
} from "@/data/catalog";

export interface ResolvedPiece {
  readonly product: Product;
  readonly colorway: Colorway;
}

export interface LookPricing {
  readonly fullCents: number;
  readonly bundleCents: number;
  readonly savingsCents: number;
}

const productsBySlug = new Map(PRODUCTS.map((product) => [product.slug, product]));

export function getProduct(slug: string): Product | undefined {
  return productsBySlug.get(slug);
}

export function getColorway(product: Product, colorwayId: string): Colorway | undefined {
  return product.colorways.find((colorway) => colorway.id === colorwayId);
}

export function getLook(id: string): Look | undefined {
  return LOOKS.find((look) => look.id === id);
}

/** Pairs each piece of a look with its product and colorway. Throws on bad data. */
export function resolveLook(look: Look): readonly ResolvedPiece[] {
  return look.pieces.map(({ productSlug, colorwayId }) => {
    const product = getProduct(productSlug);
    if (!product) {
      throw new Error(`Look "${look.id}" references unknown product "${productSlug}"`);
    }
    const colorway = getColorway(product, colorwayId);
    if (!colorway) {
      throw new Error(
        `Look "${look.id}" references unknown colorway "${colorwayId}" of "${productSlug}"`,
      );
    }
    return { product, colorway };
  });
}

/** Full price of a look and its bundle price, rounded to whole dollars. */
export function lookPricing(look: Look): LookPricing {
  const fullCents = resolveLook(look).reduce((sum, { product }) => sum + product.priceCents, 0);
  const bundleCents = Math.round((fullCents * (1 - BUNDLE_DISCOUNT)) / 100) * 100;
  return { fullCents, bundleCents, savingsCents: fullCents - bundleCents };
}

const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const withCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

export function formatPrice(cents: number): string {
  return cents % 100 === 0 ? wholeDollars.format(cents / 100) : withCents.format(cents / 100);
}

export function productPosition(slug: string): { position: number; total: number } | undefined {
  const index = PRODUCTS.findIndex((product) => product.slug === slug);
  return index === -1 ? undefined : { position: index + 1, total: PRODUCTS.length };
}

/** Previous and next products, wrapping around the ends of the catalog. */
export function adjacentProducts(slug: string): { previous: Product; next: Product } {
  const index = Math.max(
    0,
    PRODUCTS.findIndex((product) => product.slug === slug),
  );
  const count = PRODUCTS.length;
  return {
    previous: PRODUCTS[(index - 1 + count) % count],
    next: PRODUCTS[(index + 1) % count],
  };
}

export function looksWithProduct(slug: string): readonly Look[] {
  return LOOKS.filter((look) => look.pieces.some((piece) => piece.productSlug === slug));
}
