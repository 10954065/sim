"use client";

import Image from "next/image";
import { motion, useTransform, type MotionValue } from "motion/react";
import type { Look } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { getModelImage } from "@/lib/catalog";
import { LINEUP, figureLayout } from "@/lib/lineup";

const PARALLAX_PX = 20;
const POINTER_TURN_DEGREES = 4;
const FOCUS_SCALE = 0.08;
const FOCUS_DIM = 0.85;
const FOCUS_BLUR_PX = 3;
const HAZE_SATURATION = 0.12;
const HAZE_BRIGHTNESS = 0.04;

type Props = {
  look: Look;
  index: number;
  /** Continuous index of the figure at the front. */
  position: MotionValue<number>;
  /** 0 while browsing, 1 while a look is open. */
  focus: MotionValue<number>;
  /** Pointer x across the stage, from -1 to 1. */
  pointer: MotionValue<number>;
  spacing: number;
  figureHeight: number;
  /** How far the open figure slides to make room for the look panel. */
  focusShift: number;
  isActive: boolean;
  label: string;
  onSelect: (index: number) => void;
};

/** One cut-out model, placed in depth according to its distance from the front. */
export function LineupFigure({
  look,
  index,
  position,
  focus,
  pointer,
  spacing,
  figureHeight,
  focusShift,
  isActive,
  label,
  onSelect,
}: Props) {
  const image = getModelImage(look.id);
  const width = Math.round((figureHeight * image.width) / image.height);

  const offset = () => index - position.get();
  const layout = () => figureLayout(offset(), spacing);
  /** 1 for the figure at the front, falling to 0 one place away. */
  const nearness = () => Math.max(0, 1 - Math.abs(offset()));
  const depth = () => Math.min(Math.abs(offset()), LINEUP.maxDepth);

  const x = useTransform(
    () =>
      layout().x +
      pointer.get() * PARALLAX_PX * (1 - depth() / (LINEUP.maxDepth + 1)) +
      focus.get() * focusShift * nearness(),
  );
  const y = useTransform(() => layout().y);
  const scale = useTransform(() => layout().scale * (1 + focus.get() * FOCUS_SCALE * nearness()));
  const rotateY = useTransform(
    () => layout().facingDegrees * (1 - focus.get() * nearness()) + pointer.get() * POINTER_TURN_DEGREES,
  );
  const opacity = useTransform(() => layout().opacity * (1 - focus.get() * FOCUS_DIM * (1 - nearness())));
  const zIndex = useTransform(() => layout().zIndex);
  const filter = useTransform(() => {
    // Rounded to half pixels so the browser repaints the blur less often while moving.
    const blur = Math.round((layout().blur + focus.get() * FOCUS_BLUR_PX * (1 - nearness())) * 2) / 2;
    const haze = Math.min(Math.abs(offset()), 3);
    return `blur(${blur}px) saturate(${(1 - haze * HAZE_SATURATION).toFixed(3)}) brightness(${(1 + haze * HAZE_BRIGHTNESS).toFixed(3)})`;
  });

  return (
    <motion.div
      className="absolute bottom-[14%] left-1/2 origin-bottom"
      style={{ x, y, scale, rotateY, opacity, zIndex, filter, width, marginLeft: -width / 2 }}
    >
      <span
        aria-hidden="true"
        className="absolute -bottom-2.5 left-1/2 h-6 w-[80%] -translate-x-1/2 rounded-[50%] bg-ink/25 blur-md"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={label}
        onClick={() => onSelect(index)}
        className={cx(
          "relative block w-full cursor-pointer transition-transform duration-500 ease-out-expo",
          isActive && "hover:-translate-y-2",
        )}
      >
        <Image
          src={image.src}
          width={image.width}
          height={image.height}
          alt=""
          sizes="(max-width: 768px) 70vw, 34vw"
          loading={isActive ? "eager" : "lazy"}
          fetchPriority={isActive ? "high" : "auto"}
          draggable={false}
          className="pointer-events-none h-auto w-full select-none"
        />
      </button>
    </motion.div>
  );
}
