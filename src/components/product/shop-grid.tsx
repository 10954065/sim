"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { Category, Product } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { ProductCard } from "./product-card";

type Filter = "all" | Category;

const FILTERS: readonly { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "tops", label: "Tops" },
  { id: "bottoms", label: "Bottoms" },
];

export function ShopGrid({ products }: { products: readonly Product[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const visible = filter === "all" ? products : products.filter((product) => product.category === filter);

  return (
    <>
      <div role="group" aria-label="Filter by category" className="mt-8 flex flex-wrap items-center gap-2">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={cx(
              "rounded-full border px-5 py-2.5 text-sm transition-colors duration-200",
              filter === id ? "border-ink bg-ink text-paper" : "border-line hover:border-ink",
            )}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto text-sm text-ink-soft tabular-nums" aria-live="polite">
          {visible.length} pieces
        </span>
      </div>
      <motion.ul layout className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((product) => (
            <motion.li
              key={product.slug}
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              <ProductCard product={product} />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
    </>
  );
}
