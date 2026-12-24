/**
 * Product and look catalog: the single source of truth for the storefront.
 *
 * Each look is one model photo, cut out by scripts/cutout-models.mts. Each
 * product has a front photo (and a back photo where one exists) that
 * scripts/extract-garments.mts lifts the garment from; the site recolors it
 * for every colorway.
 *
 * Garments added through the products/ folder are generated into
 * added-products.ts by `npm run garments` and merged in below.
 *
 * The asset scripts import this file with Node's type stripping, so keep it free
 * of path aliases (relative .ts imports only) and use only erasable TypeScript syntax.
 */
import { ADDED_PRODUCTS } from "./added-products.ts";

export type Category = "tops" | "bottoms" | "dresses";

/** Shop rails in display order, with the name each category goes by on the site. */
export const CATEGORIES: readonly { readonly id: Category; readonly label: string }[] = [
  { id: "dresses", label: "Dresses" },
  { id: "tops", label: "Shirts & tops" },
  { id: "bottoms", label: "Trousers & skirts" },
];

/** The slice of a model's cut-out (0 = top of head, 1 = soles) that frames a garment. */
export interface ProductShot {
  readonly lookId: string;
  readonly top: number;
  readonly bottom: number;
}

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
}

export interface PhotoCredit {
  readonly photographer: string;
  readonly site: "Unsplash" | "Pexels";
  readonly photoUrl: string;
  readonly profileUrl?: string;
}

/** A photo a garment is lifted from. "look:<id>" reuses that look's model photo. */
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

export interface LookPiece {
  readonly productSlug: string;
  readonly colorwayId: string;
}

export interface Look {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly photo: ModelPhoto;
  readonly pieces: readonly LookPiece[];
}

const pexels = (id: number, photographer: string): GarmentPhoto => ({
  source: `pexels:${id}`,
  credit: { photographer, site: "Pexels", photoUrl: `https://www.pexels.com/photo/${id}/` },
});

const fromLook = (lookId: string): GarmentPhoto => ({ source: `look:${lookId}` });

const MONSTERA = "Monstera Production";
const MART = "MART PRODUCTION";

const topSizes = (measurements: readonly (readonly [number, number])[]): readonly SizeOption[] =>
  ["S", "M", "L", "XL"].map((label, i) => ({
    label,
    fit: `Chest ${measurements[i][0]} cm · Length ${measurements[i][1]} cm`,
  }));

const waistSizes = (firstWaist: number, detail: (i: number) => string): readonly SizeOption[] =>
  ["28", "30", "32", "34"].map((label, i) => ({
    label,
    fit: `Waist ${firstWaist + i * 5} cm · ${detail(i)}`,
  }));

const letterWaistSizes = (detail: (i: number) => string): readonly SizeOption[] =>
  ["XS", "S", "M", "L"].map((label, i) => ({ label, fit: `Waist ${62 + i * 5} cm · ${detail(i)}` }));

/** Products defined here; see PRODUCTS for the full list including added garments. */
export const BASE_PRODUCTS: readonly Product[] = [
  {
    slug: "heavy-tee",
    name: "Heavyweight Tee",
    category: "tops",
    priceCents: 3800,
    description: "A dense cotton tee with a structured shoulder and a neck rib that stays flat.",
    details: ["240 gsm combed cotton", "Regular fit", "Pre-shrunk", "Machine wash cold"],
    colorways: [
      { id: "black", name: "Black", hex: "#1f1f21" },
      { id: "olive", name: "Olive", hex: "#5d5a3c" },
      { id: "navy", name: "Navy", hex: "#1d2433" },
    ],
    photos: { front: pexels(6311251, MONSTERA), back: pexels(6311252, MONSTERA) },
    sizes: topSizes([
      [52, 70],
      [55, 72],
      [58, 74],
      [61, 76],
    ]),
  },
  {
    slug: "oversized-tee",
    name: "Oversized Tee",
    category: "tops",
    priceCents: 4200,
    description: "Garment-dyed jersey cut wide and long, with a dropped shoulder.",
    details: ["260 gsm cotton jersey", "Oversized fit", "Garment dyed", "Machine wash cold"],
    colorways: [{ id: "smoke", name: "Smoke", hex: "#6d675f" }],
    photos: { front: pexels(6311577, MONSTERA), back: pexels(6311575, MONSTERA) },
    sizes: topSizes([
      [58, 72],
      [61, 74],
      [64, 76],
      [67, 78],
    ]),
  },
  {
    slug: "fleece-hoodie",
    name: "Fleece Hoodie",
    category: "tops",
    priceCents: 8800,
    description: "Brushed-back fleece with a roomy hood, a kangaroo pocket and ribbed cuffs.",
    details: ["400 gsm cotton fleece", "Relaxed fit", "Double-layer hood", "Machine wash cold, dry flat"],
    colorways: [{ id: "cloud", name: "Cloud", hex: "#dfe3e8" }],
    photos: { front: pexels(8217400, MART), back: pexels(8217415, MART) },
    sizes: topSizes([
      [56, 66],
      [59, 68],
      [62, 70],
      [65, 72],
    ]),
  },
  {
    slug: "fine-knit",
    name: "Fine Knit Sweater",
    category: "tops",
    priceCents: 8600,
    description: "A fine-gauge knit with a soft crew neck and long, slightly gathered sleeves.",
    details: ["Merino and cotton blend", "Regular fit", "Ribbed cuffs and hem", "Hand wash"],
    colorways: [{ id: "marigold", name: "Marigold", hex: "#e9b82a" }],
    photos: { front: pexels(6311584, MONSTERA), back: pexels(6311582, MONSTERA) },
    sizes: topSizes([
      [46, 56],
      [49, 58],
      [52, 60],
      [55, 62],
    ]),
  },
  {
    slug: "cropped-zip",
    name: "Cropped Fleece Zip",
    category: "tops",
    priceCents: 7800,
    description: "A cropped zip-up in soft fleece with a deep collar and dropped sleeves.",
    details: ["320 gsm cotton fleece", "Cropped, boxy fit", "Two-way zip", "Machine wash cold"],
    colorways: [{ id: "candy", name: "Candy", hex: "#e3639c" }],
    photos: { front: fromLook("look-07") },
    sizes: topSizes([
      [54, 44],
      [57, 46],
      [60, 48],
      [63, 50],
    ]),
  },
  {
    slug: "straight-jeans",
    name: "Straight Jeans",
    category: "bottoms",
    priceCents: 9800,
    description: "Mid-rise jeans in rigid denim with a straight leg and a clean hem.",
    details: ["13 oz cotton denim", "Straight leg, mid rise", "Five pockets", "Wash inside out"],
    colorways: [
      { id: "black", name: "Black", hex: "#232326" },
      { id: "indigo", name: "Indigo", hex: "#2e4d73" },
    ],
    photos: { front: fromLook("look-06") },
    sizes: waistSizes(72, (i) => `Inseam ${80 + i} cm`),
  },
  {
    slug: "utility-chino",
    name: "Utility Chino",
    category: "bottoms",
    priceCents: 9200,
    description: "Washed cotton chinos with a relaxed thigh and a tapered, cuffed ankle.",
    details: ["Washed cotton twill", "Relaxed taper", "Elastic back waist", "Machine wash cold"],
    colorways: [{ id: "rust", name: "Rust", hex: "#9a5a34" }],
    photos: { front: fromLook("look-02") },
    sizes: waistSizes(74, (i) => `Inseam ${76 + i} cm`),
  },
  {
    slug: "flare-jeans",
    name: "Flare Jeans",
    category: "bottoms",
    priceCents: 10400,
    description: "High-rise jeans, fitted through the knee and flared to a long hem.",
    details: ["Stretch cotton denim", "High rise, flared leg", "Five pockets", "Wash inside out"],
    colorways: [{ id: "light-wash", name: "Light Wash", hex: "#8ea3bd" }],
    photos: { front: fromLook("look-03") },
    sizes: letterWaistSizes((i) => `Leg opening ${26 + i} cm`),
  },
  {
    slug: "bike-short",
    name: "Rib Bike Short",
    category: "bottoms",
    priceCents: 3400,
    description: "Mid-thigh shorts in a firm rib that holds its shape.",
    details: ["Cotton and elastane rib", "High waist", "Mid-thigh length", "Machine wash cold"],
    colorways: [{ id: "black", name: "Black", hex: "#222224" }],
    photos: { front: fromLook("look-04") },
    sizes: letterWaistSizes((i) => `Inseam ${17 + i} cm`),
  },
  {
    slug: "wide-trouser",
    name: "Wide Faux-Leather Trouser",
    category: "bottoms",
    priceCents: 12800,
    description: "Soft faux leather cut high and wide, with a pressed crease down each leg.",
    details: ["Polyurethane-coated viscose", "High rise, wide leg", "Front pleats", "Wipe clean"],
    colorways: [{ id: "olive", name: "Olive", hex: "#4a4536" }],
    photos: { front: fromLook("look-05") },
    sizes: letterWaistSizes((i) => `Inseam ${80 + i} cm`),
  },
  {
    slug: "fleece-wide-pant",
    name: "Wide Fleece Pant",
    category: "bottoms",
    priceCents: 7200,
    description: "Fleece trousers with a high elastic waist and a wide, pooling leg.",
    details: ["320 gsm cotton fleece", "High rise, wide leg", "Elastic waist", "Machine wash cold"],
    colorways: [{ id: "candy", name: "Candy", hex: "#e86ca3" }],
    photos: { front: fromLook("look-07") },
    sizes: letterWaistSizes((i) => `Inseam ${78 + i} cm`),
  },
];

export const PRODUCTS: readonly Product[] = [...BASE_PRODUCTS, ...ADDED_PRODUCTS];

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

const piece = (productSlug: string, colorwayId: string): LookPiece => ({ productSlug, colorwayId });

export const LOOKS: readonly Look[] = [
  {
    id: "look-01",
    name: "All Black",
    note: "Black tee, black denim. Nothing to decide.",
    photo: unsplash("1_19E6-l9ng", "Minimalism", "minimalism_brand"),
    pieces: [piece("heavy-tee", "black"), piece("straight-jeans", "black")],
  },
  {
    id: "look-02",
    name: "Workwear",
    note: "Olive tee over rust chinos, sleeves pushed up.",
    photo: unsplash("Ni-Oq5yojco", "janilson furtado", "janilson_oficial"),
    pieces: [piece("heavy-tee", "olive"), piece("utility-chino", "rust")],
  },
  {
    id: "look-03",
    name: "Soft Grey",
    note: "A big smoke tee tucked loose into flared denim.",
    photo: unsplash("EJsdvP6CzrE", "Anton K Wibowo", "antonkwibowo"),
    pieces: [piece("oversized-tee", "smoke"), piece("flare-jeans", "light-wash")],
  },
  {
    id: "look-04",
    name: "Cloud",
    note: "A pale fleece hoodie over rib bike shorts.",
    photo: unsplash("Cglj4LP4GTQ", "Mediamodifier", "mediamodifier"),
    pieces: [piece("fleece-hoodie", "cloud"), piece("bike-short", "black")],
  },
  {
    id: "look-05",
    name: "Marigold",
    note: "A bright fine knit against wide, dark faux leather.",
    photo: unsplash("3aLZs5QnZSs", "Alexis Maxell", "maxellalexis"),
    pieces: [piece("fine-knit", "marigold"), piece("wide-trouser", "olive")],
  },
  {
    id: "look-06",
    name: "Off Duty",
    note: "Navy tee and indigo jeans, the everyday pair.",
    photo: unsplash("1jpsbelJ4w4", "Or Hakim", "orhakim"),
    pieces: [piece("heavy-tee", "navy"), piece("straight-jeans", "indigo")],
  },
  {
    id: "look-07",
    name: "Candy",
    note: "A matching fleece set in loud pink.",
    photo: unsplash("2XC-i05hZF0", "Sẹ́gun Toríọlá", "seguntoriola"),
    pieces: [piece("cropped-zip", "candy"), piece("fleece-wide-pant", "candy")],
  },
];
