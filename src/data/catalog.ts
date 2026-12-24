/**
 * Product and look catalog: the single source of truth for the storefront.
 *
 * The placeholder render script (scripts/render-assets.mts) imports this file
 * directly with Node's type stripping, so it must stay self-contained: no path
 * aliases, no imports, and only erasable TypeScript syntax (no enums).
 */

export type Category = "tops" | "bottoms" | "headwear" | "footwear";

/** Garment shape used by the placeholder renderer. */
export type GarmentKind =
  | "hoodie"
  | "crewneck"
  | "tee"
  | "track-jacket"
  | "cargo"
  | "denim"
  | "beanie"
  | "sneaker";

export interface Colorway {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  /** Accent color for drawcords, stripes and soles. */
  readonly trimHex?: string;
}

export interface SizeOption {
  readonly label: string;
  readonly fit: string;
}

export interface Product {
  readonly slug: string;
  readonly name: string;
  readonly category: Category;
  readonly kind: GarmentKind;
  readonly priceCents: number;
  readonly description: string;
  readonly details: readonly string[];
  readonly colorways: readonly Colorway[];
  readonly sizes: readonly SizeOption[];
}

export interface LookPiece {
  readonly productSlug: string;
  readonly colorwayId: string;
}

export interface Look {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly pieces: readonly LookPiece[];
}

/** Every spin sequence has this many frames, 15 degrees apart. */
export const SPIN_FRAME_COUNT = 24;

/** Discount for buying every piece of a look together. */
export const BUNDLE_DISCOUNT = 0.1;

/** Pixel size of the rendered frames. Real photos should match these ratios. */
export const RENDER_SIZES = {
  look: { width: 640, height: 1280 },
  product: { width: 800, height: 800 },
} as const;

function wrapFrame(frame: number): number {
  const whole = Math.round(frame);
  return ((whole % SPIN_FRAME_COUNT) + SPIN_FRAME_COUNT) % SPIN_FRAME_COUNT;
}

function frameFile(frame: number): string {
  return `${String(wrapFrame(frame)).padStart(2, "0")}.webp`;
}

export function lookFrameSrc(lookId: string, frame: number): string {
  return `/renders/looks/${lookId}/${frameFile(frame)}`;
}

export function productFrameSrc(slug: string, colorwayId: string, frame: number): string {
  return `/renders/products/${slug}/${colorwayId}/${frameFile(frame)}`;
}

const TOP_SIZES = (measurements: readonly [number, number][]): readonly SizeOption[] =>
  ["S", "M", "L", "XL"].map((label, i) => ({
    label,
    fit: `Chest ${measurements[i][0]} cm · Length ${measurements[i][1]} cm`,
  }));

export const PRODUCTS: readonly Product[] = [
  {
    slug: "heavyweight-hoodie",
    name: "Heavyweight Hoodie",
    category: "tops",
    kind: "hoodie",
    priceCents: 8800,
    description:
      "Brushed-back fleece with a dropped shoulder, a double-layer hood and a ribbed hem that keeps its shape.",
    details: [
      "480 gsm cotton fleece",
      "Relaxed fit, dropped shoulder",
      "Double-layer hood with flat drawcords",
      "Machine wash cold, dry flat",
    ],
    colorways: [
      { id: "bone", name: "Bone", hex: "#e4ddcf", trimHex: "#f4f0e8" },
      { id: "black", name: "Black", hex: "#232325", trimHex: "#d8d4cc" },
      { id: "cobalt", name: "Cobalt", hex: "#2f54c9", trimHex: "#f1efe9" },
      { id: "ember", name: "Ember", hex: "#e2611f", trimHex: "#f6efe4" },
    ],
    sizes: TOP_SIZES([
      [58, 68],
      [61, 70],
      [64, 72],
      [67, 74],
    ]),
  },
  {
    slug: "boxy-crewneck",
    name: "Boxy Crewneck",
    category: "tops",
    kind: "crewneck",
    priceCents: 7200,
    description:
      "A cropped, boxy sweatshirt in loopback cotton with a thick rib collar and cuffs.",
    details: [
      "420 gsm loopback cotton",
      "Boxy, slightly cropped fit",
      "Wide rib collar, cuffs and hem",
      "Machine wash cold",
    ],
    colorways: [
      { id: "heather", name: "Heather Grey", hex: "#b8b7b2" },
      { id: "forest", name: "Forest", hex: "#2f4a3b" },
      { id: "mocha", name: "Mocha", hex: "#7b5b47" },
    ],
    sizes: TOP_SIZES([
      [60, 64],
      [63, 66],
      [66, 68],
      [69, 70],
    ]),
  },
  {
    slug: "oversized-tee",
    name: "Oversized Tee",
    category: "tops",
    kind: "tee",
    priceCents: 3800,
    description: "A heavy jersey tee with a wide body, a dropped shoulder and a tight neck rib.",
    details: [
      "260 gsm cotton jersey",
      "Oversized fit",
      "Garment dyed, pre-shrunk",
      "Machine wash cold",
    ],
    colorways: [
      { id: "white", name: "Off White", hex: "#f1efea" },
      { id: "black", name: "Black", hex: "#232325" },
      { id: "sand", name: "Sand", hex: "#cdb898" },
    ],
    sizes: TOP_SIZES([
      [56, 70],
      [59, 72],
      [62, 74],
      [65, 76],
    ]),
  },
  {
    slug: "track-jacket",
    name: "Panel Track Jacket",
    category: "tops",
    kind: "track-jacket",
    priceCents: 11000,
    description:
      "A soft-shell track jacket with a stand collar, a full zip and contrast piping down each sleeve.",
    details: [
      "Brushed polyester shell",
      "Two-way metal zip",
      "Contrast sleeve piping",
      "Elastic cuffs and hem",
    ],
    colorways: [
      { id: "navy", name: "Navy", hex: "#1e2a47", trimHex: "#efe9dc" },
      { id: "burgundy", name: "Burgundy", hex: "#6a1f2b", trimHex: "#efe9dc" },
    ],
    sizes: TOP_SIZES([
      [55, 66],
      [58, 68],
      [61, 70],
      [64, 72],
    ]),
  },
  {
    slug: "utility-cargo",
    name: "Utility Cargo Pant",
    category: "bottoms",
    kind: "cargo",
    priceCents: 9600,
    description:
      "Relaxed cargos in washed cotton twill with bellowed side pockets and a stacked hem.",
    details: [
      "Washed cotton twill",
      "Relaxed straight leg",
      "Bellowed cargo pockets with flaps",
      "Machine wash cold",
    ],
    colorways: [
      { id: "stone", name: "Stone", hex: "#b9ae98" },
      { id: "olive", name: "Olive", hex: "#5a5d3b" },
      { id: "black", name: "Black", hex: "#252527" },
    ],
    sizes: ["S", "M", "L", "XL"].map((label, i) => ({
      label,
      fit: `Waist ${74 + i * 5} cm · Inseam ${78 + Math.min(i * 2, 4)} cm`,
    })),
  },
  {
    slug: "wide-denim",
    name: "Wide Leg Denim",
    category: "bottoms",
    kind: "denim",
    priceCents: 10400,
    description: "Rigid 14 oz denim cut wide through the leg, with a long break over the shoe.",
    details: ["14 oz rigid cotton denim", "Wide leg, high rise", "Five pockets", "Wash inside out"],
    colorways: [
      { id: "mid-wash", name: "Mid Wash", hex: "#5b7ca4" },
      { id: "black-wash", name: "Washed Black", hex: "#34363b" },
    ],
    sizes: ["28", "30", "32", "34"].map((label, i) => ({
      label,
      fit: `Waist ${72 + i * 5} cm · Leg opening ${27 + i} cm`,
    })),
  },
  {
    slug: "rib-beanie",
    name: "Rib Beanie",
    category: "headwear",
    kind: "beanie",
    priceCents: 2800,
    description: "A deep-cuff rib beanie in soft merino blend.",
    details: ["Merino and acrylic blend", "Deep fold-over cuff", "Hand wash"],
    colorways: [
      { id: "rust", name: "Rust", hex: "#b0522b" },
      { id: "charcoal", name: "Charcoal", hex: "#3b3b3e" },
      { id: "cream", name: "Cream", hex: "#ebe3d3" },
    ],
    sizes: [{ label: "One size", fit: "Stretch rib · fits 54–60 cm" }],
  },
  {
    slug: "court-sneaker",
    name: "Court Sneaker",
    category: "footwear",
    kind: "sneaker",
    priceCents: 12000,
    description: "A low-profile leather court shoe on a stitched rubber cupsole.",
    details: ["Full-grain leather upper", "Stitched rubber cupsole", "Cushioned insole"],
    colorways: [
      { id: "white", name: "White", hex: "#f4f3ef", trimHex: "#e9e3d6" },
      { id: "black", name: "Black", hex: "#2a2a2c", trimHex: "#efebe3" },
    ],
    sizes: [40, 41, 42, 43, 44, 45].map((eu, i) => ({
      label: `EU ${eu}`,
      fit: `Insole ${(25.5 + i * 0.6).toFixed(1)} cm`,
    })),
  },
];

const piece = (productSlug: string, colorwayId: string): LookPiece => ({
  productSlug,
  colorwayId,
});

export const LOOKS: readonly Look[] = [
  {
    id: "look-01",
    name: "Off-Hours",
    note: "Bone fleece over stone cargos. The everyday uniform.",
    pieces: [
      piece("heavyweight-hoodie", "bone"),
      piece("utility-cargo", "stone"),
      piece("court-sneaker", "white"),
    ],
  },
  {
    id: "look-02",
    name: "Night Shift",
    note: "Tonal black, head to toe.",
    pieces: [
      piece("heavyweight-hoodie", "black"),
      piece("utility-cargo", "black"),
      piece("rib-beanie", "charcoal"),
      piece("court-sneaker", "black"),
    ],
  },
  {
    id: "look-03",
    name: "Weekend Wide",
    note: "Heather crewneck and wide denim. Nothing to think about.",
    pieces: [
      piece("boxy-crewneck", "heather"),
      piece("wide-denim", "mid-wash"),
      piece("court-sneaker", "white"),
    ],
  },
  {
    id: "look-04",
    name: "Ember",
    note: "One loud piece, everything else quiet.",
    pieces: [
      piece("heavyweight-hoodie", "ember"),
      piece("wide-denim", "mid-wash"),
      piece("rib-beanie", "cream"),
      piece("court-sneaker", "white"),
    ],
  },
  {
    id: "look-05",
    name: "Track Day",
    note: "A panel track jacket over relaxed cargos.",
    pieces: [
      piece("track-jacket", "navy"),
      piece("utility-cargo", "stone"),
      piece("court-sneaker", "white"),
    ],
  },
  {
    id: "look-06",
    name: "Field Notes",
    note: "Forest, olive and rust for colder days.",
    pieces: [
      piece("boxy-crewneck", "forest"),
      piece("utility-cargo", "olive"),
      piece("rib-beanie", "rust"),
      piece("court-sneaker", "black"),
    ],
  },
  {
    id: "look-07",
    name: "Static",
    note: "A sand tee over washed black denim.",
    pieces: [
      piece("oversized-tee", "sand"),
      piece("wide-denim", "black-wash"),
      piece("court-sneaker", "white"),
    ],
  },
];
