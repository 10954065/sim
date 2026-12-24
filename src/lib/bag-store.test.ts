import { describe, expect, it, vi } from "vitest";
import { BAG_STORAGE_KEY, EMPTY_BAG, createBagStore, type BagStorage } from "./bag-store";

const hoodie = { productSlug: "fleece-hoodie", colorwayId: "cloud", size: "M" };

function memoryStorage(initial: Record<string, string> = {}): BagStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

const allowAll = () => true;

describe("createBagStore", () => {
  it("starts empty when nothing is stored", () => {
    const store = createBagStore(memoryStorage(), allowAll);
    expect(store.getSnapshot()).toEqual([]);
  });

  it("restores a saved bag and drops items the catalog no longer has", () => {
    const saved = JSON.stringify([
      { ...hoodie, quantity: 2 },
      { ...hoodie, productSlug: "retired", quantity: 1 },
    ]);
    const store = createBagStore(memoryStorage({ [BAG_STORAGE_KEY]: saved }), (item) => item.productSlug !== "retired");
    expect(store.getSnapshot()).toEqual([{ ...hoodie, quantity: 2 }]);
  });

  it("returns the same snapshot until something changes", () => {
    const store = createBagStore(memoryStorage(), allowAll);
    expect(store.getSnapshot()).toBe(store.getSnapshot());
  });

  it("applies actions, saves them and notifies subscribers", () => {
    const storage = memoryStorage();
    const store = createBagStore(storage, allowAll);
    const listener = vi.fn();
    store.subscribe(listener);

    store.dispatch({ type: "add", items: [hoodie] });

    expect(store.getSnapshot()).toEqual([{ ...hoodie, quantity: 1 }]);
    expect(JSON.parse(storage.data[BAG_STORAGE_KEY])).toEqual([{ ...hoodie, quantity: 1 }]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("stops notifying after unsubscribing", () => {
    const store = createBagStore(memoryStorage(), allowAll);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.dispatch({ type: "clear" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("keeps working in memory when storage is missing or throws", () => {
    const broken: BagStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    for (const storage of [null, broken]) {
      const store = createBagStore(storage, allowAll);
      store.dispatch({ type: "add", items: [hoodie] });
      expect(store.getSnapshot()).toEqual([{ ...hoodie, quantity: 1 }]);
    }
  });

  it("picks up changes saved by another tab", () => {
    const storage = memoryStorage();
    const store = createBagStore(storage, allowAll);
    const listener = vi.fn();
    store.subscribe(listener);

    const fromOtherTab = JSON.stringify([{ ...hoodie, quantity: 3 }]);
    window.dispatchEvent(new StorageEvent("storage", { key: BAG_STORAGE_KEY, newValue: fromOtherTab }));

    expect(store.getSnapshot()).toEqual([{ ...hoodie, quantity: 3 }]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("ignores storage events for other keys", () => {
    const store = createBagStore(memoryStorage(), allowAll);
    const listener = vi.fn();
    store.subscribe(listener);
    window.dispatchEvent(new StorageEvent("storage", { key: "something-else", newValue: "[]" }));
    expect(listener).not.toHaveBeenCalled();
  });

  it("exposes a stable empty bag for server rendering", () => {
    expect(EMPTY_BAG).toEqual([]);
    expect(Object.isFrozen(EMPTY_BAG)).toBe(true);
  });
});
