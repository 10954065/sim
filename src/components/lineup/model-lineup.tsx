"use client";

import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import { BRAND } from "@/config/brand";
import { LOOKS } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { formatPrice, lookTotalCents } from "@/lib/catalog";
import { nearestIndex, snapTarget } from "@/lib/lineup";
import { LineupFigure } from "./lineup-figure";
import { LookPanel } from "./look-panel";

const COUNT = LOOKS.length;
const START_INDEX = Math.floor(COUNT / 2);
const DRAG_THRESHOLD_PX = 6;
const OVERSCROLL = 0.35;
const WHEEL_THRESHOLD = 30;
const WHEEL_COOLDOWN_MS = 380;
const NARROW_PX = 768;
const SPRING = { type: "spring", stiffness: 230, damping: 32 } as const;
const FOCUS_SPRING = { type: "spring", stiffness: 170, damping: 26 } as const;

type StageSize = { width: number; height: number };
type DragState = { startX: number; startPosition: number; pointerId: number; hasMoved: boolean };

const FALLBACK_STAGE: StageSize = { width: 1280, height: 800 };

const pad = (n: number): string => String(n).padStart(2, "0");
const clampIndex = (index: number): number => Math.min(COUNT - 1, Math.max(0, index));

/**
 * The home page hero: every look stands in a row with depth. Drag, scroll
 * sideways or use the arrows to bring a model forward; click them to shop the look.
 */
export function ModelLineup() {
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const lastWheel = useRef(0);
  const isWheelArmed = useRef(true);
  const isReducedMotion = useReducedMotion() ?? false;

  const position = useMotionValue(START_INDEX);
  const focus = useMotionValue(0);
  const pointer = useSpring(0, { stiffness: 60, damping: 18 });
  const wordmarkX = useTransform(pointer, (value) => value * -28);
  const wordmarkOpacity = useTransform(focus, [0, 1], [1, 0.35]);

  const [activeIndex, setActiveIndex] = useState(START_INDEX);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [shouldPanelTakeFocus, setShouldPanelTakeFocus] = useState(false);
  const [measured, setMeasured] = useState<StageSize | null>(null);
  const stage = measured ?? FALLBACK_STAGE;

  useMotionValueEvent(position, "change", (value) => setActiveIndex(nearestIndex(value, COUNT)));

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setMeasured({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const goTo = useCallback(
    (index: number, velocity = 0) => {
      const target = clampIndex(index);
      if (isReducedMotion) position.set(target);
      else animate(position, target, { ...SPRING, velocity });
    },
    [isReducedMotion, position],
  );

  const setFocused = useCallback(
    (isFocused: boolean) => {
      animate(focus, isFocused ? 1 : 0, isReducedMotion ? { duration: 0 } : FOCUS_SPRING);
    },
    [focus, isReducedMotion],
  );

  const openLook = useCallback(
    (index: number, isSwitching = false) => {
      setShouldPanelTakeFocus(!isSwitching);
      goTo(index);
      setOpenIndex(clampIndex(index));
      setFocused(true);
    },
    [goTo, setFocused],
  );

  const closeLook = useCallback(() => {
    setOpenIndex(null);
    setFocused(false);
    stageRef.current?.focus({ preventScroll: true });
    // Clear a /#look-xx hash so following the same link again reopens the look.
    if (LOOKS.some((look) => `#${look.id}` === window.location.hash)) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [setFocused]);

  // Links like /#look-03 (from a product page) open that look.
  useEffect(() => {
    const openFromHash = () => {
      const index = LOOKS.findIndex((look) => `#${look.id}` === window.location.hash);
      if (index === -1) return;
      position.jump(index);
      focus.jump(1);
      setShouldPanelTakeFocus(true);
      setOpenIndex(index);
    };
    const frame = requestAnimationFrame(openFromHash);
    window.addEventListener("hashchange", openFromHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, [position, focus]);

  const spacing = Math.min(250, Math.max(110, stage.width * 0.14));
  const figureHeight = Math.min(820, Math.max(340, stage.height * 0.72));
  const isNarrow = stage.width < NARROW_PX;
  const focusShift = isNarrow ? 0 : -Math.min(stage.width * 0.17, 300);

  function handleSelect(index: number) {
    if (openIndex !== null) openLook(index, true);
    else if (index === nearestIndex(position.get(), COUNT)) openLook(index);
    else goTo(index);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (openIndex !== null || event.button !== 0) return;
    drag.current = { startX: event.clientX, startPosition: position.get(), pointerId: event.pointerId, hasMoved: false };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1);
    const current = drag.current;
    if (!current) return;
    const dx = event.clientX - current.startX;
    if (!current.hasMoved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
      current.hasMoved = true;
      position.stop();
      current.startPosition = position.get() + dx / spacing;
      event.currentTarget.setPointerCapture(current.pointerId);
    }
    if (current.hasMoved) {
      const next = current.startPosition - dx / spacing;
      position.set(Math.min(COUNT - 1 + OVERSCROLL, Math.max(-OVERSCROLL, next)));
    }
  }

  function settle() {
    const velocity = position.getVelocity();
    goTo(snapTarget(position.get(), velocity, COUNT), velocity);
  }

  function handlePointerUp() {
    const current = drag.current;
    drag.current = null;
    if (!current?.hasMoved) return;
    // A drag ends with a click on whatever is under the pointer; swallow that one.
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    }, 0);
    settle();
  }

  function handlePointerCancel() {
    const current = drag.current;
    drag.current = null;
    if (current?.hasMoved) settle();
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.stopPropagation();
    event.preventDefault();
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (openIndex !== null) return;
    const isSideways = Math.abs(event.deltaX) >= Math.max(WHEEL_THRESHOLD, Math.abs(event.deltaY));
    if (!isSideways) {
      // The gesture (or its inertia) has died down; the next swipe may step again.
      if (Math.abs(event.deltaX) < WHEEL_THRESHOLD) isWheelArmed.current = true;
      return;
    }
    const now = performance.now();
    if (!isWheelArmed.current || now - lastWheel.current < WHEEL_COOLDOWN_MS) return;
    isWheelArmed.current = false;
    lastWheel.current = now;
    goTo(nearestIndex(position.get(), COUNT) + Math.sign(event.deltaX));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = nearestIndex(position.get(), COUNT);
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const target = current + (event.key === "ArrowRight" ? 1 : -1);
      if (openIndex !== null) openLook(target, true);
      else goTo(target);
    } else if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
      event.preventDefault();
      openLook(current);
    } else if (event.key === "Escape" && openIndex !== null) {
      closeLook();
    }
  }

  const active = LOOKS[activeIndex];
  const openLookData = openIndex === null ? null : LOOKS[openIndex];
  const isOpen = openLookData !== null;

  return (
    <section
      id="lineup"
      aria-label="The lineup"
      className="relative isolate h-svh min-h-160 overflow-hidden bg-[radial-gradient(ellipse_at_50%_70%,#fbf8f2_0%,var(--color-paper)_55%,var(--color-paper-deep)_100%)]"
    >
      <div
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="Lineup of looks. Use the arrow keys to browse and Enter to shop the look at the front."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={() => pointer.set(0)}
        onClickCapture={handleClickCapture}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className={cx(
          "absolute inset-0 touch-pan-y overscroll-x-contain select-none focus-visible:shadow-[inset_0_0_0_3px_var(--color-ink)] focus-visible:outline-none",
          isOpen ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        )}
      >
        <motion.p
          aria-hidden="true"
          style={{ x: wordmarkX, opacity: wordmarkOpacity }}
          className="pointer-events-none absolute top-[17%] left-1/2 -translate-x-1/2 font-display text-[clamp(5.5rem,20vw,21rem)] leading-none tracking-[-0.03em] whitespace-nowrap text-ink/[0.07]"
        >
          {BRAND.name.charAt(0) + BRAND.name.slice(1).toLowerCase()}
        </motion.p>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-[radial-gradient(ellipse_at_50%_20%,rgba(22,21,19,0.09),transparent_65%)] [mask-image:linear-gradient(to_bottom,transparent,black_35%)]"
        />

        <div
          className={cx(
            "absolute inset-0 perspective-[1600px] transition-opacity duration-700",
            measured ? "opacity-100" : "opacity-0",
          )}
        >
          {LOOKS.map((look, index) => (
            <LineupFigure
            key={look.id}
            look={look}
            index={index}
            position={position}
            focus={focus}
            pointer={pointer}
            spacing={spacing}
            figureHeight={figureHeight}
            focusShift={focusShift}
            isActive={index === activeIndex}
            label={index === activeIndex ? `Shop the ${look.name} look` : `Bring the ${look.name} look to the front`}
            onSelect={handleSelect}
            />
          ))}
        </div>
      </div>

      <p className="pointer-events-none absolute top-20 left-5 text-xs tracking-[0.22em] text-ink-soft uppercase md:top-28 md:left-10">
        {BRAND.collection} · {BRAND.season}
      </p>
      <p className="pointer-events-none absolute top-20 right-5 hidden text-right text-xs text-ink-soft md:top-28 md:right-10 md:block">
        Drag to browse · click a model to shop the look
      </p>

      <p className="sr-only" aria-live="polite">
        {`Look ${activeIndex + 1} of ${COUNT}: ${active.name}`}
      </p>
      <div
        inert={isOpen}
        className={cx(
          "pointer-events-none absolute inset-x-0 bottom-0 z-120 px-5 pb-6 transition-opacity duration-300 md:px-10 md:pb-9",
          isOpen && "opacity-0",
        )}
      >
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="text-xs tracking-[0.22em] text-ink-soft tabular-nums">
              {pad(activeIndex + 1)} / {pad(COUNT)}
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.h2
                key={active.id}
                initial={{ y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -16, opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="mt-1 font-display text-5xl leading-none md:text-7xl"
              >
                {active.name}
              </motion.h2>
            </AnimatePresence>
            <p className="mt-2 text-sm text-ink-soft">
              {active.pieces.length} pieces · {formatPrice(lookTotalCents(active))}
            </p>
          </div>
          <div className={cx("flex items-center gap-2", !isOpen && "pointer-events-auto")}>
            <button
              type="button"
              onClick={() => goTo(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous look"
              className="hidden size-12 place-items-center rounded-full border border-ink/20 bg-paper/60 backdrop-blur transition-colors hover:border-ink disabled:opacity-30 md:grid"
            >
              <ArrowLeftIcon className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => goTo(activeIndex + 1)}
              disabled={activeIndex === COUNT - 1}
              aria-label="Next look"
              className="hidden size-12 place-items-center rounded-full border border-ink/20 bg-paper/60 backdrop-blur transition-colors hover:border-ink disabled:opacity-30 md:grid"
            >
              <ArrowRightIcon className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => openLook(activeIndex)}
              className="h-12 rounded-full bg-ink px-6 text-sm font-medium whitespace-nowrap text-paper transition-[background-color,transform] duration-200 hover:bg-ink/85 active:scale-[0.97]"
            >
              Shop this look
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {openLookData && openIndex !== null && (
          <LookPanel
            key={openLookData.id}
            look={openLookData}
            position={openIndex + 1}
            total={COUNT}
            onClose={closeLook}
            shouldTakeFocus={shouldPanelTakeFocus}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
