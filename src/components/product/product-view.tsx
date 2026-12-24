"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useBag } from "@/components/bag/bag-provider";
import { ArrowLeftIcon, ArrowRightIcon, BagIcon } from "@/components/ui/icons";
import { SizePicker } from "@/components/ui/size-picker";
import type { Colorway, Product } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { formatPrice } from "@/lib/catalog";
import { GarmentShot } from "./garment-shot";
import { TiltStage } from "./tilt-stage";

type Neighbour = { slug: string; name: string };

type Props = {
  product: Product;
  position: { position: number; total: number };
  previous: Neighbour;
  next: Neighbour;
  looks: readonly { id: string; name: string }[];
};

const pad = (n: number): string => String(n).padStart(2, "0");
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function ProductView({ product, position, previous, next, looks }: Props) {
  const { add } = useBag();
  const [colorwayId, setColorwayId] = useState(product.colorways[0].id);
  const [size, setSize] = useState<string | null>(null);
  const colorway = product.colorways.find((c) => c.id === colorwayId) ?? product.colorways[0];

  function handleAdd() {
    if (!size) return;
    add([{ productSlug: product.slug, colorwayId: colorway.id, size }]);
  }

  return (
    <article className="mx-auto grid max-w-[1500px] gap-x-16 gap-y-10 px-5 pt-24 pb-24 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:px-10 md:pt-32">
      <div className="md:sticky md:top-28 md:self-start">
        <div className="flex items-center justify-between text-sm text-ink-soft">
          <span className="tracking-[0.22em] tabular-nums">
            {pad(position.position)} / {pad(position.total)}
          </span>
          <div className="flex gap-2">
            <NeighbourLink neighbour={previous} direction="previous" />
            <NeighbourLink neighbour={next} direction="next" />
          </div>
        </div>

        <div className="relative mt-4 overflow-hidden rounded-[32px] bg-[radial-gradient(ellipse_at_50%_38%,#fbf8f3_0%,var(--color-paper-deep)_78%)] px-6 pt-8 pb-12 md:px-12">
          <TiltStage className="mx-auto aspect-[4/5] w-full max-w-[min(560px,calc((100svh-17rem)*0.8))]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={colorway.id}
                className="absolute inset-0"
                initial={{ opacity: 0, rotateY: -28, scale: 0.94 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                exit={{ opacity: 0, rotateY: 28, scale: 0.94 }}
                transition={{ duration: 0.7, ease: EASE_OUT }}
              >
                <GarmentShot
                  shot={colorway.shot}
                  alt={`${product.name} in ${colorway.name}, worn by a model`}
                  sizes="(max-width: 768px) 90vw, 45vw"
                  className="absolute inset-0"
                  isEager
                />
              </motion.div>
            </AnimatePresence>
          </TiltStage>
          {product.colorways.length > 1 && (
            <ColorDots colorways={product.colorways} value={colorway.id} onChange={setColorwayId} />
          )}
          <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-xs whitespace-nowrap text-ink-faint">
            Move to tilt · drag to swing
          </p>
        </div>
      </div>

      <div className="flex flex-col md:pt-10">
        <p className="text-xs tracking-[0.22em] text-ink-soft uppercase">
          {product.category === "tops" ? "Tops" : "Bottoms"}
        </p>
        <h1 className="mt-3 font-display text-[clamp(3rem,6vw,5.5rem)] leading-[0.92]">{product.name}</h1>
        <p className="mt-5 text-2xl tabular-nums">{formatPrice(product.priceCents)}</p>

        <p className="mt-10 text-sm">
          <span className="text-ink-soft">Color</span>{" "}
          <span className="font-medium" aria-live="polite">
            {colorway.name}
          </span>
        </p>

        <div className="mt-6">
          <p className="mb-3 text-sm text-ink-soft">Size</p>
          <SizePicker sizes={product.sizes} value={size} onChange={setSize} label="Size" />
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!size}
          className="mt-8 flex h-14 items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-paper transition-[background-color,transform] duration-200 hover:bg-ink/85 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-ink/15 disabled:text-ink-soft"
        >
          <BagIcon className="size-5" />
          {size ? "Add to bag" : "Choose a size"}
        </button>

        <p className="mt-10 max-w-md leading-relaxed text-ink-soft">{product.description}</p>
        <ul className="mt-6 space-y-2 border-t border-line pt-6 text-sm">
          {product.details.map((detail) => (
            <li key={detail} className="flex gap-3">
              <span aria-hidden="true" className="text-ink-faint">
                —
              </span>
              {detail}
            </li>
          ))}
        </ul>

        {looks.length > 0 && <WornIn looks={looks} productName={product.name} />}
      </div>
    </article>
  );
}

function NeighbourLink({ neighbour, direction }: { neighbour: Neighbour; direction: "previous" | "next" }) {
  const Icon = direction === "previous" ? ArrowLeftIcon : ArrowRightIcon;
  const label = `${direction === "previous" ? "Previous" : "Next"} piece: ${neighbour.name}`;
  return (
    <Link
      href={`/product/${neighbour.slug}`}
      aria-label={label}
      className="grid size-10 place-items-center rounded-full border border-line transition-colors hover:border-ink hover:bg-ink hover:text-paper"
    >
      <Icon className="size-4" />
    </Link>
  );
}

type ColorDotsProps = {
  colorways: readonly Colorway[];
  value: string;
  onChange: (id: string) => void;
};

/** Vertical color swatches on the edge of the stage. */
function ColorDots({ colorways, value, onChange }: ColorDotsProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Color"
      className="absolute top-1/2 right-4 flex -translate-y-1/2 flex-col gap-3 md:right-6"
    >
      {colorways.map((colorway) => {
        const isSelected = colorway.id === value;
        return (
          <button
            key={colorway.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={colorway.name}
            title={colorway.name}
            onClick={() => onChange(colorway.id)}
            className={cx(
              "size-6 rounded-full ring-1 ring-ink/20 transition-[transform,box-shadow] duration-300 ease-out-expo hover:scale-110",
              isSelected && "scale-110 shadow-[0_0_0_3px_var(--color-paper),0_0_0_4.5px_var(--color-ink)]",
            )}
            style={{ backgroundColor: colorway.hex }}
          />
        );
      })}
    </div>
  );
}

function WornIn({ looks, productName }: { looks: readonly { id: string; name: string }[]; productName: string }) {
  return (
    <section aria-label={`Looks with the ${productName}`} className="mt-12 border-t border-line pt-6">
      <h2 className="text-xs tracking-[0.22em] text-ink-soft uppercase">Worn in</h2>
      <ul className="mt-4 flex flex-wrap gap-3">
        {looks.map((look) => (
          <li key={look.id}>
            <Link
              href={`/#${look.id}`}
              className="group flex items-center gap-3 rounded-full border border-line py-1 pr-4 pl-1 transition-colors hover:border-ink"
            >
              <GarmentShot
                shot={{ lookId: look.id, top: 0, bottom: 0.3 }}
                alt=""
                sizes="40px"
                hasFade={false}
                className="relative size-9 rounded-full bg-paper-deep"
              />
              <span className="text-sm">{look.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
