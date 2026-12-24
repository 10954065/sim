/**
 * The sections each shop rail is divided into, in the order they hang, like the
 * dividers on a rail in a real shop. Every product names one as its "type".
 * Keep them grouped rail by rail, in the order of CATEGORIES in catalog.ts.
 *
 * The garment engine validates product.json files against this list before the
 * generated catalog exists, so keep it free of runtime imports.
 */
import type { Category } from "./catalog.ts";

export type GarmentType =
  | "day-dresses"
  | "evening-dresses"
  | "tees"
  | "shirts"
  | "knitwear"
  | "jackets"
  | "jeans"
  | "trousers"
  | "skirts"
  | "shorts";

export interface GarmentTypeInfo {
  readonly id: GarmentType;
  readonly category: Category;
  readonly label: string;
}

export const GARMENT_TYPES: readonly GarmentTypeInfo[] = [
  { id: "day-dresses", category: "dresses", label: "Day dresses" },
  { id: "evening-dresses", category: "dresses", label: "Evening dresses" },
  { id: "tees", category: "tops", label: "T-shirts" },
  { id: "shirts", category: "tops", label: "Shirts & blouses" },
  { id: "knitwear", category: "tops", label: "Knitwear" },
  { id: "jackets", category: "tops", label: "Jackets" },
  { id: "jeans", category: "bottoms", label: "Jeans" },
  { id: "trousers", category: "bottoms", label: "Trousers" },
  { id: "skirts", category: "bottoms", label: "Skirts" },
  { id: "shorts", category: "bottoms", label: "Shorts" },
];
