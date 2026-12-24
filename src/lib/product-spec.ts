/**
 * Validates a garment added through the products/ folder (products/<slug>/product.json)
 * and turns it into a catalog Product. Used by scripts/extract-garments.mts, so it
 * must stay free of path aliases and runtime imports.
 */
import type { Category, Colorway, GarmentPhoto, PhotoCredit, Product, SizeOption } from "../data/catalog.ts";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX = /^#[0-9a-f]{6}$/i;
/** Remote photos by id, or a plain file name inside the product's folder (no paths). */
const PHOTO = /^(?:pexels:\d{4,12}|unsplash:[A-Za-z0-9_-]{6,20}|[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.(?:jpe?g|png|webp))$/;
const MAX_COLORS = 8;
const MAX_DETAILS = 8;

const trueToSize = (labels: readonly string[]): readonly SizeOption[] =>
  labels.map((label) => ({ label, fit: "True to size" }));

const DEFAULT_SIZES: Readonly<Record<Category, readonly SizeOption[]>> = {
  tops: trueToSize(["S", "M", "L", "XL"]),
  bottoms: trueToSize(["28", "30", "32", "34"]),
  dresses: trueToSize(["XS", "S", "M", "L"]),
};

const isCategory = (value: unknown): value is Category =>
  typeof value === "string" && Object.hasOwn(DEFAULT_SIZES, value);

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function text(value: unknown, field: string, max: number, problems: string[]): string {
  if (typeof value === "string" && value.trim().length > 0 && value.length <= max) return value.trim();
  problems.push(`"${field}" must be text of 1 to ${max} characters`);
  return "";
}

function photo(value: unknown, field: string, slug: string, credit: PhotoCredit | undefined, problems: string[]) {
  if (typeof value !== "string" || !PHOTO.test(value)) {
    problems.push(`"${field}" must be "pexels:<id>", "unsplash:<id>" or a .jpg/.png/.webp file in the product folder`);
    return undefined;
  }
  const source = value.includes(":") ? value : `products/${slug}/${value}`;
  const result: GarmentPhoto = credit ? { source, credit } : { source };
  return result;
}

function credit(value: unknown, problems: string[]): PhotoCredit | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value) || typeof value.photographer !== "string" || typeof value.url !== "string") {
    problems.push(`"credit" must have "photographer", "site" and "url"`);
    return undefined;
  }
  if (value.site !== "Pexels" && value.site !== "Unsplash") problems.push(`"credit.site" must be "Pexels" or "Unsplash"`);
  if (!/^https:\/\//.test(value.url)) problems.push(`"credit.url" must start with https://`);
  return { photographer: value.photographer, site: value.site === "Unsplash" ? "Unsplash" : "Pexels", photoUrl: value.url };
}

function colors(value: unknown, problems: string[]): Colorway[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_COLORS) {
    problems.push(`"colors" must list 1 to ${MAX_COLORS} colors`);
    return [];
  }
  return value.flatMap((entry, index) => {
    if (!isRecord(entry) || typeof entry.name !== "string" || typeof entry.hex !== "string" || !HEX.test(entry.hex)) {
      problems.push(`colors[${index}] must have a "name" and a "hex" like "#1f4fbf"`);
      return [];
    }
    return [{ id: slugify(entry.name) || `color-${index + 1}`, name: entry.name, hex: entry.hex.toLowerCase() }];
  });
}

function sizes(value: unknown, category: Category, problems: string[]): readonly SizeOption[] {
  if (value === undefined) return DEFAULT_SIZES[category];
  if (!Array.isArray(value) || value.length === 0) {
    problems.push(`"sizes" must be a list like [{ "label": "M", "fit": "Chest 55 cm" }]`);
    return DEFAULT_SIZES[category];
  }
  return value.flatMap((entry, index) => {
    if (!isRecord(entry) || typeof entry.label !== "string" || entry.label.length === 0) {
      problems.push(`sizes[${index}] needs a "label"`);
      return [];
    }
    return [{ label: entry.label, fit: typeof entry.fit === "string" ? entry.fit : "True to size" }];
  });
}

export function parseProductSpec(raw: unknown, slug: string): Product {
  const where = `products/${slug}/product.json`;
  if (!SLUG.test(slug)) throw new Error(`${where}: folder names must be lowercase words joined by dashes`);
  if (!isRecord(raw)) throw new Error(`${where} must contain a JSON object`);

  const problems: string[] = [];
  const name = text(raw.name, "name", 60, problems);
  const category: Category = isCategory(raw.category) ? raw.category : "tops";
  if (!isCategory(raw.category)) problems.push(`"category" must be "tops", "bottoms" or "dresses"`);
  const isValidPrice = typeof raw.price === "number" && raw.price > 0 && raw.price < 100_000;
  if (!isValidPrice) problems.push(`"price" must be a price in dollars, like 88`);
  const description = text(raw.description, "description", 400, problems);
  const details = Array.isArray(raw.details) ? raw.details.filter((d): d is string => typeof d === "string") : [];
  if (details.length > MAX_DETAILS) problems.push(`"details" can list at most ${MAX_DETAILS} lines`);

  const photoCredit = credit(raw.credit, problems);
  const photos = isRecord(raw.photos) ? raw.photos : {};
  const front = photo(photos.front, "photos.front", slug, photoCredit, problems);
  const back = photos.back === undefined ? undefined : photo(photos.back, "photos.back", slug, photoCredit, problems);
  const colorways = colors(raw.colors, problems);
  const sizeOptions = sizes(raw.sizes, category, problems);

  for (const flag of ["recolor", "hanger"] as const) {
    if (raw[flag] !== undefined && typeof raw[flag] !== "boolean") problems.push(`"${flag}" must be true or false`);
  }
  if (problems.length > 0 || !front) {
    throw new Error(`${where} has problems:\n- ${problems.join("\n- ")}`);
  }

  return {
    slug,
    name,
    category,
    priceCents: Math.round((raw.price as number) * 100),
    description,
    details: details.slice(0, MAX_DETAILS),
    colorways,
    sizes: sizeOptions,
    photos: back ? { front, back } : { front },
    recolor: raw.recolor !== false,
    hanger: raw.hanger !== false,
  };
}
