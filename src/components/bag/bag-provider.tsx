"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createBagStore, EMPTY_BAG, type BagStorage } from "@/lib/bag-store";
import { cartCount, cartSubtotalCents, type CartItem, type CartLine } from "@/lib/cart";
import { getColorway, getProduct } from "@/lib/catalog";

type BagContextValue = {
  lines: readonly CartLine[];
  count: number;
  subtotalCents: number;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  add: (items: readonly CartItem[]) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
};

const BagContext = createContext<BagContextValue | null>(null);

/** True when the item still exists in the catalog, in that color and size. */
export function isKnownItem(item: CartItem): boolean {
  const product = getProduct(item.productSlug);
  if (!product || !getColorway(product, item.colorwayId)) return false;
  return product.sizes.some((size) => size.label === item.size);
}

function browserStorage(): BagStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Some browsers throw when storage is disabled; the bag then lives in memory.
    return null;
  }
}

const getServerSnapshot = () => EMPTY_BAG;

export function BagProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createBagStore(browserStorage(), isKnownItem));
  const lines = useSyncExternalStore(store.subscribe, store.getSnapshot, getServerSnapshot);
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const add = useCallback(
    (items: readonly CartItem[]) => {
      store.dispatch({ type: "add", items });
      setIsOpen(true);
    },
    [store],
  );
  const setQuantity = useCallback(
    (key: string, quantity: number) => store.dispatch({ type: "setQuantity", key, quantity }),
    [store],
  );
  const remove = useCallback((key: string) => store.dispatch({ type: "remove", key }), [store]);

  const value = useMemo<BagContextValue>(
    () => ({
      lines,
      count: cartCount(lines),
      subtotalCents: cartSubtotalCents(lines, (slug) => getProduct(slug)?.priceCents),
      isOpen,
      open,
      close,
      add,
      setQuantity,
      remove,
    }),
    [lines, isOpen, open, close, add, setQuantity, remove],
  );

  return <BagContext value={value}>{children}</BagContext>;
}

export function useBag(): BagContextValue {
  const context = useContext(BagContext);
  if (!context) throw new Error("useBag must be used inside <BagProvider>");
  return context;
}
