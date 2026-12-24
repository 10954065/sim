/** Bag state: a pure, immutable reducer plus helpers for totals and storage. */

export interface CartItem {
  readonly productSlug: string;
  readonly colorwayId: string;
  readonly size: string;
}

export interface CartLine extends CartItem {
  readonly quantity: number;
}

export type CartAction =
  | { readonly type: "add"; readonly items: readonly CartItem[] }
  | { readonly type: "setQuantity"; readonly key: string; readonly quantity: number }
  | { readonly type: "remove"; readonly key: string }
  | { readonly type: "clear" }
  | { readonly type: "hydrate"; readonly lines: readonly CartLine[] };

export const MAX_LINE_QUANTITY = 10;

export function lineKey(item: CartItem): string {
  return `${item.productSlug}:${item.colorwayId}:${item.size}`;
}

function clampQuantity(quantity: number): number {
  return Math.min(MAX_LINE_QUANTITY, Math.max(0, Math.floor(quantity)));
}

function addItem(lines: readonly CartLine[], item: CartItem): readonly CartLine[] {
  const key = lineKey(item);
  const existing = lines.find((line) => lineKey(line) === key);
  if (!existing) {
    return [...lines, { ...item, quantity: 1 }];
  }
  return lines.map((line) =>
    lineKey(line) === key ? { ...line, quantity: clampQuantity(line.quantity + 1) } : line,
  );
}

export function cartReducer(
  state: readonly CartLine[],
  action: CartAction,
): readonly CartLine[] {
  switch (action.type) {
    case "add":
      return action.items.reduce(addItem, state);
    case "setQuantity": {
      if (!Number.isFinite(action.quantity)) return state;
      const quantity = clampQuantity(action.quantity);
      if (quantity === 0) return state.filter((line) => lineKey(line) !== action.key);
      return state.map((line) => (lineKey(line) === action.key ? { ...line, quantity } : line));
    }
    case "remove":
      return state.filter((line) => lineKey(line) !== action.key);
    case "clear":
      return [];
    case "hydrate":
      return action.lines;
  }
}

export function cartCount(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function cartSubtotalCents(
  lines: readonly CartLine[],
  unitPriceCents: (productSlug: string) => number | undefined,
): number {
  return lines.reduce((sum, line) => sum + (unitPriceCents(line.productSlug) ?? 0) * line.quantity, 0);
}

function isStoredLine(value: unknown): value is CartLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.productSlug === "string" &&
    typeof line.colorwayId === "string" &&
    typeof line.size === "string" &&
    typeof line.quantity === "number" &&
    Number.isFinite(line.quantity)
  );
}

/**
 * Reads a bag saved in localStorage. The data is untrusted: anything malformed,
 * unknown to the catalog or out of range is dropped or clamped.
 */
export function parseStoredCart(
  raw: string | null,
  isValidItem: (item: CartItem) => boolean,
): CartLine[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const merged = new Map<string, CartLine>();
  for (const value of parsed) {
    if (!isStoredLine(value)) continue;
    const item: CartItem = {
      productSlug: value.productSlug,
      colorwayId: value.colorwayId,
      size: value.size,
    };
    if (!isValidItem(item)) continue;
    const key = lineKey(item);
    const quantity = clampQuantity((merged.get(key)?.quantity ?? 0) + value.quantity);
    merged.set(key, { ...item, quantity });
  }
  return [...merged.values()].filter((line) => line.quantity > 0);
}
