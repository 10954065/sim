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
import type { GarmentType, Product } from "@/data/catalog";
import { formatPrice, getGarmentImage, hangingLengthCm, railSections } from "@/lib/catalog";
import { HangingGarment, productHangLayout } from "./hanging-garment";

/** Rendered px (before --line-scale) per cm a garment hangs, so a short sits higher than trousers. */
const PX_PER_CM = 3.5;
const MAX_SWING_DEGREES = 14;
const SWING_PER_VELOCITY = 1 / 90;
const DRAG_THRESHOLD_PX = 5;
/** Room left of a section's divider when a section link slides the rail to it. */
const SECTION_INSET_PX = 24;

type Props = {
  products: readonly Product[];
  label: string;
  /** Show a link per section above the rail that slides it to that section. */
  hasSectionLinks?: boolean;
};

/**
 * Width (px at line scale 1) of a product's hanging box. The part of the photo below the
 * hanger is drawn as long as the piece really hangs, so every garment keeps its true size.
 */
export function itemWidth(product: Product): number {
  const image = getGarmentImage(product.slug);
  const hangingShare = Math.max(0.5, 1 - image.hang.y);
  const imageHeight = (hangingLengthCm(product) * PX_PER_CM) / hangingShare;
  return Math.round((imageHeight * image.width) / image.height);
}

/**
 * Garments hanging from a wire, like a rail in a shop: sorted by type, each section
 * behind a round divider. Scroll or drag sideways and they swing with the motion;
 * hover one and it wobbles on its hook.
 */
export function Clothesline({ products, label, hasSectionLinks = false }: Props) {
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

  function scrollToSection(type: GarmentType) {
    const element = scroller.current;
    const section = element?.querySelector<HTMLElement>(`[data-section="${type}"]`);
    if (!element || !section) return;
    element.scrollTo({
      left: Math.max(0, section.offsetLeft - SECTION_INSET_PX),
      behavior: isReducedMotion ? "auto" : "smooth",
    });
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

  const sections = railSections(products);
  // Where each section starts in the rail as a whole, so no two neighbours share a spring.
  const firstIndexes = sections.map((_, index) =>
    sections.slice(0, index).reduce((count, section) => count + section.products.length, 0),
  );

  return (
    <section aria-label={label}>
      {hasSectionLinks && (
        <nav aria-label={`${label} sections`} className="mx-auto max-w-[1600px] px-5 md:px-10">
          <ul className="flex flex-wrap gap-2">
            {sections.map(({ type, products: pieces }) => (
              <li key={type.id}>
                <button
                  type="button"
                  onClick={() => scrollToSection(type.id)}
                  className="inline-flex items-baseline gap-1.5 rounded-full border border-ink/15 px-3.5 py-1.5 text-sm transition-colors hover:border-ink focus-visible:border-ink"
                >
                  {type.label} <span className="text-xs text-ink-soft tabular-nums">{pieces.length}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="relative">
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
          <ul className="relative flex w-max min-w-full items-start gap-12 px-5 pt-8 pb-14 md:gap-20 md:px-10">
            <li
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-8 h-[1.5px] bg-ink/45 shadow-[0_3px_6px_rgba(22,21,19,0.18)]"
            />
            {sections.map(({ type, products: pieces }, sectionIndex) => (
              <li key={type.id} data-section={type.id} className="flex items-start gap-7 md:gap-12">
                <RailDivider label={type.label} count={pieces.length} swing={swing} />
                <ul aria-label={type.label} className="flex items-start gap-10 md:gap-14">
                  {pieces.map((product, index) => (
                    <li key={product.slug}>
                      <HangingItem product={product} index={firstIndexes[sectionIndex] + index} swing={swing} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

type RailDividerProps = { label: string; count: number; swing: MotionValue<number> };

/** Where the wire passes through a divider, from its top edge (px). */
const DIVIDER_HOLE_PX = 14;

/**
 * A round section divider slipped over the wire, like the discs on a shop rail.
 * Hidden from screen readers: the section's list already carries its name.
 */
function RailDivider({ label, count, swing }: RailDividerProps) {
  const sway = useSpring(swing, { stiffness: 150, damping: 8 });
  const hole = `radial-gradient(circle at 50% ${DIVIDER_HOLE_PX}px, transparent 4.5px, #000 5px)`;

  return (
    <motion.div
      aria-hidden="true"
      style={{ rotate: sway, transformOrigin: `50% ${DIVIDER_HOLE_PX}px`, marginTop: -DIVIDER_HOLE_PX }}
      className="will-change-transform"
    >
      <div
        className="grid size-24 place-items-center rounded-full bg-ink px-3 pt-4 text-center text-paper shadow-[0_10px_22px_-12px_rgba(22,21,19,0.7)] md:size-28"
        style={{ maskImage: hole, WebkitMaskImage: hole }}
      >
        <span>
          <span className="block font-display text-[15px] leading-[1.05] md:text-lg">{label}</span>
          <span className="mt-1 block text-[10px] tracking-[0.16em] text-paper/65 uppercase tabular-nums">
            {count} {count === 1 ? "piece" : "pieces"}
          </span>
        </span>
      </div>
    </motion.div>
  );
}

type HangingItemProps = { product: Product; index: number; swing: MotionValue<number> };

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
