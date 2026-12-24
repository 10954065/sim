"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useBag } from "@/components/bag/bag-provider";
import { GarmentImage } from "@/components/product/garment-image";
import { CloseIcon, PlusIcon } from "@/components/ui/icons";
import { SizePicker } from "@/components/ui/size-picker";
import type { Look } from "@/data/catalog";
import { formatPrice, lookTotalCents, resolveLook } from "@/lib/catalog";

type Props = {
  look: Look;
  position: number;
  total: number;
  onClose: () => void;
  /** Move keyboard focus into the panel when it opens (not when switching looks). */
  shouldTakeFocus?: boolean;
};

const pad = (n: number): string => String(n).padStart(2, "0");

/** "Shop the look": every piece the model wears, with sizes and add-to-bag. */
export function LookPanel({ look, position, total, onClose, shouldTakeFocus = true }: Props) {
  const { add } = useBag();
  const titleId = useId();
  const [sizes, setSizes] = useState<Readonly<Record<string, string>>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const pieces = resolveLook(look);
  const isComplete = pieces.every(({ product }) => Boolean(sizes[product.slug]));
  const { credit } = look.photo;

  useEffect(() => {
    if (shouldTakeFocus) heading.current?.focus({ preventScroll: true });
    // Only on mount: a newly opened look decides once whether to take focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function chooseSize(slug: string, size: string) {
    setSizes((current) => ({ ...current, [slug]: size }));
  }

  function addPiece(productSlug: string, colorwayId: string) {
    const size = sizes[productSlug];
    if (size) add([{ productSlug, colorwayId, size }]);
  }

  function addLook() {
    if (!isComplete) return;
    add(
      pieces.map(({ product, colorway }) => ({
        productSlug: product.slug,
        colorwayId: colorway.id,
        size: sizes[product.slug],
      })),
    );
  }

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
      className="absolute inset-x-3 bottom-3 z-[150] max-h-[62svh] overflow-y-auto rounded-[28px] border border-line/80 bg-paper/90 p-5 shadow-[0_40px_100px_-40px_rgba(22,21,19,0.45)] backdrop-blur-xl md:inset-x-auto md:top-1/2 md:right-[5vw] md:bottom-auto md:max-h-[78svh] md:w-[400px] md:-translate-y-1/2 md:p-7"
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

      <ul className="mt-6 space-y-5">
        {pieces.map(({ product, colorway }) => (
          <li key={product.slug} className="flex gap-4">
            <div className="grid aspect-[4/5] w-[72px] shrink-0 place-items-center rounded-2xl bg-paper-deep p-2">
              <GarmentImage productSlug={product.slug} hex={colorway.hex} alt="" sizes="72px" className="max-h-full w-full" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <Link href={`/product/${product.slug}`} className="truncate font-medium hover:underline">
                  {product.name}
                </Link>
                <span className="text-sm tabular-nums">{formatPrice(product.priceCents)}</span>
              </div>
              <p className="text-xs text-ink-soft">{colorway.name}</p>
              <div className="mt-2 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <SizePicker
                    sizes={product.sizes}
                    value={sizes[product.slug] ?? null}
                    onChange={(size) => chooseSize(product.slug, size)}
                    label={`${product.name} size`}
                    isCompact
                  />
                </div>
                <button
                  type="button"
                  onClick={() => addPiece(product.slug, colorway.id)}
                  disabled={!sizes[product.slug]}
                  aria-label={`Add ${product.name} to bag`}
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-ink transition-colors hover:bg-ink hover:text-paper disabled:border-line disabled:text-ink-faint disabled:hover:bg-transparent"
                >
                  <PlusIcon className="size-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 border-t border-line pt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-ink-soft">The whole look</span>
          <span className="text-xl tabular-nums">{formatPrice(lookTotalCents(look))}</span>
        </div>
        <button
          type="button"
          onClick={addLook}
          disabled={!isComplete}
          className="mt-4 h-13 w-full rounded-full bg-ink text-sm font-medium text-paper transition-[background-color,transform] duration-200 hover:bg-ink/85 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-ink/15 disabled:text-ink-soft"
        >
          {isComplete ? "Add the whole look" : "Choose a size for each piece"}
        </button>
        <p className="mt-4 text-[11px] text-ink-faint">
          Photo by{" "}
          <a href={credit.profileUrl} target="_blank" rel="noopener noreferrer" className="underline">
            {credit.photographer}
          </a>{" "}
          on{" "}
          <a href={credit.photoUrl} target="_blank" rel="noopener noreferrer" className="underline">
            Unsplash
          </a>
        </p>
      </div>
    </motion.aside>
  );
}
