/**
 * The bag as a tiny external store that React reads with useSyncExternalStore.
 * It persists to localStorage, survives storage being blocked, and follows
 * changes made in other tabs.
 */
import { cartReducer, parseStoredCart, type CartAction, type CartItem, type CartLine } from "./cart";

export const BAG_STORAGE_KEY = "standstill-bag-v1";

/** Snapshot used while rendering on the server and during hydration. */
export const EMPTY_BAG: readonly CartLine[] = Object.freeze([]);

export type BagStorage = Pick<Storage, "getItem" | "setItem">;

export interface BagStore {
  getSnapshot: () => readonly CartLine[];
  subscribe: (listener: () => void) => () => void;
  dispatch: (action: CartAction) => void;
}

export function createBagStore(
  storage: BagStorage | null,
  isValidItem: (item: CartItem) => boolean,
): BagStore {
  let lines: readonly CartLine[] | null = null;
  const listeners = new Set<() => void>();

  function parse(raw: string | null): readonly CartLine[] {
    return parseStoredCart(raw, isValidItem);
  }

  function load(): readonly CartLine[] {
    if (lines === null) {
      try {
        lines = parse(storage?.getItem(BAG_STORAGE_KEY) ?? null);
      } catch {
        // Blocked storage (for example private browsing): start with an empty bag.
        lines = EMPTY_BAG;
      }
    }
    return lines;
  }

  function notify() {
    for (const listener of listeners) listener();
  }

  function handleStorage(event: StorageEvent) {
    if (event.key !== BAG_STORAGE_KEY) return;
    lines = parse(event.newValue);
    notify();
  }

  return {
    getSnapshot: load,
    subscribe(listener) {
      if (listeners.size === 0 && typeof window !== "undefined") {
        window.addEventListener("storage", handleStorage);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined") {
          window.removeEventListener("storage", handleStorage);
        }
      };
    },
    dispatch(action) {
      lines = cartReducer(load(), action);
      try {
        storage?.setItem(BAG_STORAGE_KEY, JSON.stringify(lines));
      } catch {
        // Full or blocked storage: the bag keeps working for this visit.
      }
      notify();
    },
  };
}
