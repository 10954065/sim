"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { ArrowRightIcon, CloseIcon } from "@/components/ui/icons";
import type { Look } from "@/data/catalog";

type Props = {
  look: Look;
  position: number;
  total: number;
  onClose: () => void;
  /** Move keyboard focus into the panel when it opens (not when switching looks). */
  shouldTakeFocus?: boolean;
};

const pad = (n: number): string => String(n).padStart(2, "0");

/** A lookbook card for the model at the front: the look's name, a note on how it's worn and the photo credit. */
export function LookPanel({ look, position, total, onClose, shouldTakeFocus = true }: Props) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const { credit } = look.photo;

  useEffect(() => {
    if (shouldTakeFocus) heading.current?.focus({ preventScroll: true });
    // Only on mount: a newly opened look decides once whether to take focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    onClose();
  }

  return (
    <motion.aside
      aria-labelledby={titleId}
      onKeyDown={handleKeyDown}
      initial={{ opacity: 0, x: 48 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 48 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="absolute inset-x-3 bottom-3 z-[150] max-h-[62svh] overflow-y-auto rounded-[28px] border border-line/80 bg-paper/90 p-5 shadow-[0_40px_100px_-40px_rgba(22,21,19,0.45)] backdrop-blur-xl md:inset-x-auto md:top-1/2 md:right-[5vw] md:bottom-auto md:max-h-[78svh] md:w-[360px] md:-translate-y-1/2 md:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <p className="text-xs tracking-[0.22em] text-ink-soft uppercase tabular-nums">
          Look {pad(position)} / {pad(total)}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close look"
          className="-m-2 grid size-10 place-items-center rounded-full transition-colors hover:bg-ink/5"
        >
          <CloseIcon className="size-5" />
        </button>
      </div>
      <h2 id={titleId} ref={heading} tabIndex={-1} className="mt-2 font-display text-5xl leading-none outline-none">
        {look.name}
      </h2>
      <p className="mt-3 text-sm text-ink-soft">{look.note}</p>

      <div className="mt-6 border-t border-line pt-5">
        <Link
          href="/shop"
          className="group flex h-13 w-full items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-paper transition-[background-color,transform] duration-200 hover:bg-ink/85 active:scale-[0.98]"
        >
          Browse the rails
          <ArrowRightIcon className="size-4 transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5" />
        </Link>
        <p className="mt-4 text-[11px] text-ink-faint">
          Photo by{" "}
          <a href={credit.profileUrl} target="_blank" rel="noopener noreferrer" className="underline">
            {credit.photographer}
          </a>{" "}
          on{" "}
          <a href={credit.photoUrl} target="_blank" rel="noopener noreferrer" className="underline">
            {credit.site}
          </a>
        </p>
      </div>
    </motion.aside>
  );
}
