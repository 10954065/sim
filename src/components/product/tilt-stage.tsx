"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { cx } from "@/lib/cx";

const MAX_TILT_X = 8;
const MAX_TILT_Y = 12;
const MAX_SWING = 36;
const SWING_PER_PX = 0.22;
/** A drag at least this far sideways turns the garment around (when it has a back). */
const SWIPE_PX = 70;

type Props = {
  children: ReactNode;
  className?: string;
  onSwipe?: (direction: 1 | -1) => void;
};

const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

/**
 * Gives a flat photo depth: it floats, leans toward the pointer and swings like
 * a garment on a hanger when dragged, then springs back with a little wobble.
 */
export function TiltStage({ children, className, onSwipe }: Props) {
  const isReducedMotion = useReducedMotion() ?? false;
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const swing = useMotionValue(0);
  const rotateX = useSpring(tiltX, { stiffness: 150, damping: 18 });
  const rotateY = useSpring(
    useTransform(() => tiltY.get() + swing.get()),
    { stiffness: 120, damping: 9 },
  );
  const shadowX = useTransform(rotateY, (degrees) => degrees * -1.4);
  const dragStartX = useRef<number | null>(null);
  const lastX = useRef(0);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    lastX.current = event.clientX;
    if (isReducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    tiltY.set(px * MAX_TILT_Y * 2);
    tiltX.set(-py * MAX_TILT_X * 2);
    if (dragStartX.current !== null) {
      swing.set(clamp((event.clientX - dragStartX.current) * SWING_PER_PX, MAX_SWING));
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    dragStartX.current = event.clientX;
    lastX.current = event.clientX;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Capture only keeps the drag going outside the stage; it works without it.
    }
  }

  function release() {
    const start = dragStartX.current;
    dragStartX.current = null;
    swing.set(0);
    if (start !== null && onSwipe && Math.abs(lastX.current - start) >= SWIPE_PX) {
      onSwipe(lastX.current > start ? 1 : -1);
    }
  }

  function handlePointerLeave() {
    release();
    tiltX.set(0);
    tiltY.set(0);
  }

  return (
    <div
      className={cx("relative touch-pan-y select-none [perspective:1100px]", className)}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={handlePointerLeave}
    >
      <motion.div style={{ x: shadowX }} className="pointer-events-none absolute inset-x-[22%] -bottom-1 h-8" aria-hidden="true">
        <div className="h-full w-full rounded-[50%] bg-ink/30 blur-xl motion-safe:animate-float-shadow" />
      </motion.div>
      <motion.div
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="relative h-full w-full cursor-grab active:cursor-grabbing"
      >
        <div className="relative h-full w-full motion-safe:animate-float">{children}</div>
      </motion.div>
    </div>
  );
}
