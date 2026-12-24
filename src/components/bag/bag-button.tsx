"use client";

import { AnimatePresence, motion } from "motion/react";
import { BagIcon } from "@/components/ui/icons";
import { useBag } from "./bag-provider";

export function BagButton() {
  const { count, open } = useBag();
  const label = `Open bag, ${count} ${count === 1 ? "item" : "items"}`;

  return (
    <button
      type="button"
      onClick={open}
      aria-label={label}
      className="relative grid size-11 place-items-center rounded-full transition-colors duration-200 hover:bg-ink/5 active:scale-95"
    >
      <BagIcon className="size-[22px]" />
      <AnimatePresence mode="popLayout" initial={false}>
        {count > 0 && (
          <motion.span
            key={count}
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.3, opacity: 0 }}
            transition={{ type: "spring", stiffness: 600, damping: 28 }}
            className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-paper tabular-nums"
          >
            {count}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
