"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import type { SizeOption } from "@/data/catalog";
import { cx } from "@/lib/cx";

type Props = {
  sizes: readonly SizeOption[];
  value: string | null;
  onChange: (label: string) => void;
  label: string;
  isCompact?: boolean;
};

const KEY_STEPS: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/** Segmented size control: a radio group with arrow-key navigation and a sliding highlight. */
export function SizePicker({ sizes, value, onChange, label, isCompact = false }: Props) {
  const highlightId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = sizes.findIndex((size) => size.label === value);
  const tabbableIndex = Math.max(0, selectedIndex);
  const fit = selectedIndex === -1 ? "Pick a size to see its measurements." : sizes[selectedIndex].fit;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = KEY_STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + sizes.length) % sizes.length;
    onChange(sizes[next].label);
    buttons.current[next]?.focus();
  }

  return (
    <div>
      <div
        role="radiogroup"
        aria-label={label}
        className="flex gap-0.5 rounded-full border border-line bg-paper/70 p-1"
      >
        {sizes.map((size, index) => {
          const isSelected = index === selectedIndex;
          return (
            <button
              key={size.label}
              ref={(element) => {
                buttons.current[index] = element;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={index === tabbableIndex ? 0 : -1}
              onClick={() => onChange(size.label)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cx(
                "relative flex-1 rounded-full font-medium whitespace-nowrap transition-colors duration-200",
                isCompact ? "h-8 px-1.5 text-xs" : "h-11 px-3 text-sm",
                isSelected ? "text-paper" : "text-ink-soft hover:text-ink",
              )}
            >
              {isSelected && (
                <motion.span
                  layoutId={highlightId}
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: "spring", stiffness: 520, damping: 40 }}
                />
              )}
              <span className="relative">{size.label}</span>
            </button>
          );
        })}
      </div>
      {!isCompact && (
        <p className="mt-2 text-sm text-ink-soft" aria-live="polite">
          {fit}
        </p>
      )}
    </div>
  );
}
