"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useBag } from "@/components/bag/bag-provider";
import { ArrowLeftIcon, ArrowRightIcon, BagIcon } from "@/components/ui/icons";
import { SizePicker } from "@/components/ui/size-picker";
import type { Colorway, GarmentView, Product } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { formatPrice, hasBackView, productPhotoCredits } from "@/lib/catalog";
import { GarmentShot } from "./garment-shot";
import { HangingGarment, productHangLayout } from "./hanging-garment";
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

/** A quick turn around the hanger's hook: out to the side, then in from the other side. */
const TURN_VARIANTS = {
  enter: (direction: 1 | -1) => ({ rotateY: direction * -90, opacity: 0 }),
  center: { rotateY: 0, opacity: 1 },
  exit: (direction: 1 | -1) => ({ rotateY: direction * 90, opacity: 0 }),
};

const VIEWS: readonly GarmentView[] = ["front", "back"];
/** Width / height of the stage box the hanging garment must fit in. */
const STAGE_ASPECT = 4 / 5;

export function ProductView({ product, position, previous, next, looks }: Props) {
  const { add } = useBag();
  const [colorwayId, setColorwayId] = useState(product.colorways[0].id);
  const [size, setSize] = useState<string | null>(null);
  const [view, setView] = useState<GarmentView>("front");
  const [turnDirection, setTurnDirection] = useState<1 | -1>(1);
  const canTurn = hasBackView(product.slug);
  const credits = productPhotoCredits(product);
  const colorway = product.colorways.find((c) => c.id === colorwayId) ?? product.colorways[0];

  function turn(direction: 1 | -1, to?: GarmentView) {
    if (!canTurn) return;
    const next = to ?? (view === "front" ? "back" : "front");
    if (next === view) return;
    setTurnDirection(direction);
    setView(next);
  }
  // Fit the hanging garment inside the stage: full width if it is wide, otherwise full height.
  const stageWidthShare = Math.min(1, productHangLayout(product, view).aspect / STAGE_ASPECT) * 0.94;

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
          <TiltStage
            className="mx-auto flex aspect-[4/5] w-full max-w-[min(560px,calc((100svh-17rem)*0.8))] items-start justify-center pt-2"
            onSwipe={canTurn ? (direction) => turn(direction) : undefined}
          >
            <AnimatePresence mode="wait" initial={false} custom={turnDirection}>
              <motion.div
                key={view}
                custom={turnDirection}
                variants={TURN_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
                className="flex w-full justify-center"
                style={{ transformPerspective: 1200 }}
              >
                <HangingGarment
                  product={product}
                  hex={colorway.hex}
                  view={view}
                  hasHanger={view === "front"}
                  alt={`${product.name} in ${colorway.name}, ${view}`}
                  sizes="(max-width: 768px) 90vw, 520px"
                  isEager
                  className="mx-auto"
                  style={{ width: `${stageWidthShare * 100}%` }}
                />
              </motion.div>
            </AnimatePresence>
          </TiltStage>
          {product.colorways.length > 1 && (
            <ColorDots colorways={product.colorways} value={colorway.id} onChange={setColorwayId} />
          )}
          {canTurn ? (
            <ViewSwitch view={view} onChange={(next) => turn(next === "back" ? 1 : -1, next)} />
          ) : (
            <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-xs whitespace-nowrap text-ink-faint">
              Drag to swing it on the hanger
            </p>
          )}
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

        {credits.length > 0 && (
          <p className="mt-10 text-[11px] text-ink-faint">
            Product photos by{" "}
            {credits.map((credit, index) => (
              <span key={credit.photographer}>
                {index > 0 && ", "}
                <a href={credit.profileUrl ?? credit.photoUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  {credit.photographer}
                </a>{" "}
                on {credit.site}
              </span>
            ))}
          </p>
        )}
      </div>
    </article>
  );
}

/** "Front · Back" switch under the garment, like turning it around on the rail. */
function ViewSwitch({ view, onChange }: { view: GarmentView; onChange: (view: GarmentView) => void }) {
  return (
    <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 text-xs whitespace-nowrap text-ink-soft">
      <div role="radiogroup" aria-label="View" className="flex rounded-full border border-line bg-paper/80 p-0.5 backdrop-blur">
        {VIEWS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={view === option}
            onClick={() => onChange(option)}
            className={cx(
              "rounded-full px-3 py-1 capitalize transition-colors duration-200",
              view === option ? "bg-ink text-paper" : "hover:text-ink",
            )}
          >
            {option}
          </button>
        ))}
      </div>
      <span className="hidden text-ink-faint sm:inline">swipe to turn</span>
    </div>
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
