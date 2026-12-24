"use client";

import Link from "next/link";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from "motion/react";
import { useRef, type MouseEvent, type PointerEvent } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import type { Product } from "@/data/catalog";
import { formatPrice, getGarmentImage, MODEL_HEIGHT_PX } from "@/lib/catalog";
import { HangingGarment, productHangLayout } from "./hanging-garment";

/** Rendered height (px, before --line-scale) of a garment as tall as a whole model. */
const LINE_SCALE_PX = 620;
const MAX_SWING_DEGREES = 14;
const SWING_PER_VELOCITY = 1 / 90;
const DRAG_THRESHOLD_PX = 5;

type Props = {
  products: readonly Product[];
  label: string;
};

/** Width (px at line scale 1) of a product's hanging box; every garment keeps its true relative size. */
function itemWidth(product: Product): number {
  const image = getGarmentImage(product.slug);
  const garmentHeight = (image.height / MODEL_HEIGHT_PX) * LINE_SCALE_PX;
  return Math.round((garmentHeight * image.width) / image.height);
}

/**
 * Garments hanging from a wire, like a rail in a shop. Scroll or drag sideways
 * and they swing with the motion; hover one and it wobbles on its hook.
 */
export function Clothesline({ products, label }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startScroll: number; hasMoved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const isReducedMotion = useReducedMotion() ?? false;
  const { scrollX } = useScroll({ container: scroller });
  const velocity = useVelocity(scrollX);
  const swing = useTransform(velocity, (v) =>
    isReducedMotion ? 0 : Math.max(-MAX_SWING_DEGREES, Math.min(MAX_SWING_DEGREES, -v * SWING_PER_VELOCITY)),
  );

  function scrollByPage(direction: 1 | -1) {
    const element = scroller.current;
    if (!element) return;
    element.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: isReducedMotion ? "auto" : "smooth" });
  }

  // Mouse users drag the rail; touch and trackpads scroll it natively.
  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { startX: event.clientX, startScroll: event.currentTarget.scrollLeft, hasMoved: false };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    const dx = event.clientX - current.startX;
    if (!current.hasMoved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
      current.hasMoved = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Capture only keeps the drag going outside the rail; dragging works without it.
      }
    }
    if (current.hasMoved) event.currentTarget.scrollLeft = current.startScroll - dx;
  }

  function handlePointerUp() {
    if (drag.current?.hasMoved) {
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
    drag.current = null;
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <section aria-label={label} className="relative">
      <div className="pointer-events-none absolute top-1/2 right-0 left-0 z-10 hidden -translate-y-1/2 justify-between px-3 md:flex">
        <button
          type="button"
          onClick={() => scrollByPage(-1)}
          aria-label={`Scroll ${label} left`}
          className="pointer-events-auto grid size-11 place-items-center rounded-full border border-ink/15 bg-paper/80 backdrop-blur transition-colors hover:border-ink"
        >
          <ArrowLeftIcon className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollByPage(1)}
          aria-label={`Scroll ${label} right`}
          className="pointer-events-auto grid size-11 place-items-center rounded-full border border-ink/15 bg-paper/80 backdrop-blur transition-colors hover:border-ink"
        >
          <ArrowRightIcon className="size-5" />
        </button>
      </div>
      <div
        ref={scroller}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClickCapture={handleClickCapture}
        className="overflow-x-auto overscroll-x-contain [--line-scale:0.62] [scrollbar-width:none] md:[--line-scale:1] [&::-webkit-scrollbar]:hidden"
      >
        <ul className="relative flex w-max min-w-full items-start gap-10 px-5 pt-8 pb-14 md:gap-14 md:px-10">
          <li aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-8 h-[1.5px] bg-ink/45 shadow-[0_3px_6px_rgba(22,21,19,0.18)]" />
          {products.map((product, index) => (
            <li key={product.slug}>
              <HangingItem product={product} index={index} swing={swing} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

type HangingItemProps = {
  product: Product;
  index: number;
  swing: MotionValue<number>;
};

function HangingItem({ product, index, swing }: HangingItemProps) {
  const isReducedMotion = useReducedMotion() ?? false;
  const [lead] = product.colorways;
  const layout = productHangLayout(product);
  // Slightly different springs per garment so the rail never moves in lockstep.
  const sway = useSpring(swing, { stiffness: 110 + (index % 3) * 28, damping: 6 + (index % 2) * 2 });
  const wobble = useMotionValue(0);
  const rotate = useTransform(() => sway.get() + wobble.get());

  function handleHover() {
    if (isReducedMotion) return;
    animate(wobble, 0, { type: "spring", velocity: 90, stiffness: 160, damping: 5 });
  }

  return (
    <motion.div
      style={{ rotate, transformOrigin: `${layout.origin.x * 100}% 0%` }}
      onHoverStart={handleHover}
      className="will-change-transform"
    >
      <Link
        href={`/product/${product.slug}`}
        aria-label={`${product.name}, ${formatPrice(product.priceCents)}`}
        draggable={false}
        className="group block transition-transform duration-500 ease-out-expo hover:-translate-y-1.5 focus-visible:-translate-y-1.5"
        style={{ width: `calc(${itemWidth(product)}px * var(--line-scale))` }}
      >
        <HangingGarment product={product} hex={lead.hex} sizes="(max-width: 768px) 40vw, 320px" hasTag />
      </Link>
    </motion.div>
  );
}
