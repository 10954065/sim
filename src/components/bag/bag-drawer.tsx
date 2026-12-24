"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { GarmentImage } from "@/components/product/garment-image";
import { CloseIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { formatPrice, getColorway, getProduct } from "@/lib/catalog";
import { MAX_LINE_QUANTITY, lineKey, type CartLine } from "@/lib/cart";
import { useBag } from "./bag-provider";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps Tab and Shift+Tab inside the drawer while it is open. */
function trapFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Tab") return;
  const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function BagDrawer() {
  const { lines, count, subtotalCents, isOpen, close, setQuantity, remove } = useBag();
  const closeButton = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
      returnFocusTo?.focus();
    };
  }, [isOpen, close]);

  // Removing a line unmounts the focused button; keep focus inside the drawer.
  useEffect(() => {
    if (!isOpen || !drawer.current) return;
    if (!drawer.current.contains(document.activeElement)) closeButton.current?.focus();
  }, [lines, isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="scrim"
            aria-hidden="true"
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-ink/30 backdrop-blur-[2px]"
          />
          <motion.aside
            key="drawer"
            ref={drawer}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bag-title"
            onKeyDown={trapFocus}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 38 }}
            className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-md flex-col bg-paper shadow-[-30px_0_80px_-40px_rgba(22,21,19,0.5)]"
          >
            <header className="flex items-center justify-between border-b border-line px-6 py-5">
              <h2 id="bag-title" className="font-display text-4xl leading-none">
                Bag <span className="font-sans text-base text-ink-soft tabular-nums">({count})</span>
              </h2>
              <button
                ref={closeButton}
                type="button"
                onClick={close}
                aria-label="Close bag"
                className="grid size-10 place-items-center rounded-full transition-colors hover:bg-ink/5"
              >
                <CloseIcon className="size-5" />
              </button>
            </header>

            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
                <p className="font-display text-3xl">Your bag is empty.</p>
                <p className="text-sm text-ink-soft">Pick a model from the lineup and step into their look.</p>
                <Link
                  href="/#lineup"
                  onClick={close}
                  className="mt-2 rounded-full border border-ink px-6 py-3 text-sm font-medium transition-colors hover:bg-ink hover:text-paper"
                >
                  Browse the lineup
                </Link>
              </div>
            ) : (
              <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
                {lines.map((line) => (
                  <BagLine
                    key={lineKey(line)}
                    line={line}
                    onQuantity={setQuantity}
                    onRemove={remove}
                    onNavigate={close}
                  />
                ))}
              </ul>
            )}

            <footer className="border-t border-line px-6 py-6">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-soft">Subtotal</span>
                <span className="text-xl font-medium tabular-nums">{formatPrice(subtotalCents)}</span>
              </div>
              <button
                type="button"
                disabled
                className="mt-5 h-14 w-full cursor-not-allowed rounded-full bg-ink/15 text-sm font-medium text-ink-soft"
              >
                Checkout opens soon
              </button>
              <p className="mt-3 text-center text-xs text-ink-faint">
                Payments aren&apos;t connected yet, so nothing will be charged.
              </p>
            </footer>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

type BagLineProps = {
  line: CartLine;
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
  onNavigate: () => void;
};

function BagLine({ line, onQuantity, onRemove, onNavigate }: BagLineProps) {
  const product = getProduct(line.productSlug);
  const colorway = product ? getColorway(product, line.colorwayId) : undefined;
  if (!product || !colorway) return null;
  const key = lineKey(line);

  return (
    <li className="flex gap-4 py-5">
      <div className="grid aspect-[4/5] w-20 shrink-0 place-items-center rounded-xl bg-paper-deep p-2">
        <GarmentImage productSlug={product.slug} hex={colorway.hex} alt="" sizes="80px" className="max-h-full w-full" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-3">
          <Link href={`/product/${product.slug}`} onClick={onNavigate} className="truncate font-medium hover:underline">
            {product.name}
          </Link>
          <span className="tabular-nums">{formatPrice(product.priceCents * line.quantity)}</span>
        </div>
        <p className="mt-0.5 text-sm text-ink-soft">
          {colorway.name} · {line.size}
        </p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <div className="flex items-center rounded-full border border-line">
            <button
              type="button"
              aria-label={`Remove one ${product.name}`}
              onClick={() => onQuantity(key, line.quantity - 1)}
              className="grid size-9 place-items-center rounded-full transition-colors hover:bg-ink/5"
            >
              <MinusIcon className="size-4" />
            </button>
            <span className="w-6 text-center text-sm tabular-nums" aria-live="polite">
              {line.quantity}
            </span>
            <button
              type="button"
              aria-label={`Add one ${product.name}`}
              disabled={line.quantity >= MAX_LINE_QUANTITY}
              onClick={() => onQuantity(key, line.quantity + 1)}
              className="grid size-9 place-items-center rounded-full transition-colors hover:bg-ink/5 disabled:opacity-30"
            >
              <PlusIcon className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onRemove(key)}
            className="text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
