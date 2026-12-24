/**
 * Product and lookbook catalog: the single source of truth for the storefront.
 *
 * Every product is a real garment photographed on its own (on a hanger or laid
 * flat), added through products/<slug>/product.json. `npm run garments` lifts
 * it off its photo and generates added-products.ts from those folders.
 *
 * Each look is one model photo for the lookbook on the home page, cut out by
 * scripts/cutout-models.mts. Looks are inspiration only: they sell nothing.
 *
 * The asset scripts import this file with Node's type stripping, so keep it free
 * of path aliases (relative .ts imports only) and use only erasable TypeScript syntax.
 */
import { ADDED_PRODUCTS } from "./added-products.ts";
import { GARMENT_TYPES, type GarmentType } from "./garment-types.ts";

export { GARMENT_TYPES, type GarmentType, type GarmentTypeInfo } from "./garment-types.ts";

export type Category = "tops" | "bottoms" | "dresses";

/** Shop rails in display order, with the name each category goes by on the site. */
export const CATEGORIES: readonly { readonly id: Category; readonly label: string }[] = [
  { id: "dresses", label: "Dresses" },
  { id: "tops", label: "Shirts & tops" },
  { id: "bottoms", label: "Trousers & skirts" },
];

export interface Colorway {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
}

export interface SizeOption {
  readonly label: string;
  readonly fit: string;
}

export interface Product {
  readonly slug: string;
  readonly name: string;
  readonly category: Category;
  /** The section of its rail it hangs in, e.g. jeans among the trousers and skirts. */
  readonly type: GarmentType;
  readonly priceCents: number;
  readonly description: string;
  readonly details: readonly string[];
  readonly colorways: readonly Colorway[];
  readonly sizes: readonly SizeOption[];
  readonly photos: { readonly front: GarmentPhoto; readonly back?: GarmentPhoto };
  /** false keeps the photo's own colors (prints, patterns); colorways then only name the color. */
  readonly recolor?: boolean;
  /** false when the photo already shows its own hanger, so none is drawn. */
  readonly hanger?: boolean;
  /** How far the piece hangs below its hanger, in cm; sets its size on the rails. */
  readonly length?: number;
}

export interface PhotoCredit {
  readonly photographer: string;
  readonly site: "Unsplash" | "Pexels";
  readonly photoUrl: string;
  readonly profileUrl?: string;
}

/** A photo a garment is lifted from: "pexels:<id>", "unsplash:<id>" or a path relative to the project root. */
export interface GarmentPhoto {
  readonly source: string;
  readonly credit?: PhotoCredit;
}

export type GarmentView = "front" | "back";

export interface ModelPhoto {
  /** "unsplash:<photo id>" or a path to a local photo, relative to the project root. */
  readonly source: string;
  readonly credit: PhotoCredit;
}

export interface Look {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly photo: ModelPhoto;
}

const RAIL_ORDER: readonly GarmentType[] = GARMENT_TYPES.map((type) => type.id);

/** Every product in the order it hangs: rail by rail, section by section, then by name. */
export const PRODUCTS: readonly Product[] = [...ADDED_PRODUCTS].sort(
  (a, b) => RAIL_ORDER.indexOf(a.type) - RAIL_ORDER.indexOf(b.type),
);

const unsplash = (
  id: string,
  photographer: string,
  username: string,
): ModelPhoto => ({
  source: `unsplash:${id}`,
  credit: {
    photographer,
    site: "Unsplash",
    profileUrl: `https://unsplash.com/@${username}`,
    photoUrl: `https://unsplash.com/photos/${id}`,
  },
});

export const LOOKS: readonly Look[] = [
  {
    id: "look-01",
    name: "All Black",
    note: "Black tee, black denim. Nothing to decide.",
    photo: unsplash("1_19E6-l9ng", "Minimalism", "minimalism_brand"),
  },
  {
    id: "look-02",
    name: "Workwear",
    note: "Olive tee over rust chinos, sleeves pushed up.",
    photo: unsplash("Ni-Oq5yojco", "janilson furtado", "janilson_oficial"),
  },
  {
    id: "look-03",
    name: "Soft Grey",
    note: "A big smoke tee tucked loose into flared denim.",
    photo: unsplash("EJsdvP6CzrE", "Anton K Wibowo", "antonkwibowo"),
  },
  {
    id: "look-04",
    name: "Cloud",
    note: "A pale fleece hoodie over rib bike shorts.",
    photo: unsplash("Cglj4LP4GTQ", "Mediamodifier", "mediamodifier"),
  },
  {
    id: "look-05",
    name: "Marigold",
    note: "A bright fine knit against wide, dark faux leather.",
    photo: unsplash("3aLZs5QnZSs", "Alexis Maxell", "maxellalexis"),
  },
  {
    id: "look-06",
    name: "Off Duty",
    note: "Navy tee and indigo jeans, the everyday pair.",
    photo: unsplash("1jpsbelJ4w4", "Or Hakim", "orhakim"),
  },
  {
    id: "look-07",
    name: "Candy",
    note: "A matching fleece set in loud pink.",
    photo: unsplash("2XC-i05hZF0", "Sẹ́gun Toríọlá", "seguntoriola"),
  },
];
