/**
 * Layout of the model lineup. Each figure depends on its offset from the active
 * position: further figures sit higher, smaller, hazier and turned toward the
 * centre (a CSS rotateY on the cut-out photo), which reads as depth.
 */

export interface FigureLayout {
  /** Horizontal offset from the centre, in px. */
  readonly x: number;
  /** Vertical offset in px; negative values move the figure up (further back). */
  readonly y: number;
  readonly scale: number;
  readonly opacity: number;
  /** Blur radius in px. */
  readonly blur: number;
  readonly zIndex: number;
  /** rotateY toward the centre, in degrees; negative turns the figure to its left. */
  readonly facingDegrees: number;
}

export const LINEUP = {
  maxDepth: 3.5,
  /** Spacing multiplier for figures past the first neighbour. */
  farSpacing: 0.78,
  scaleStep: 0.15,
  liftPx: 18,
  fadeStart: 0.5,
  fadeStep: 0.25,
  blurStep: 2.2,
  facingStep: 14,
  maxFacingDegrees: 32,
  momentumSeconds: 0.2,
} as const;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Adding 0 turns -0 into 0 so layouts compare cleanly. */
const tidy = (value: number): number => value + 0;

export function figureLayout(offset: number, spacingPx: number): FigureLayout {
  const distance = Math.abs(offset);
  const side = Math.sign(offset);
  const depth = Math.min(distance, LINEUP.maxDepth);
  const spread = distance <= 1 ? distance : 1 + (distance - 1) * LINEUP.farSpacing;

  return {
    x: tidy(side * spacingPx * spread),
    y: tidy(-LINEUP.liftPx * depth),
    scale: 1 - LINEUP.scaleStep * depth,
    opacity: clamp(1 - LINEUP.fadeStep * Math.max(0, distance - LINEUP.fadeStart), 0, 1),
    blur: LINEUP.blurStep * depth,
    zIndex: 100 - Math.round(distance * 10),
    facingDegrees: tidy(
      clamp(-offset * LINEUP.facingStep, -LINEUP.maxFacingDegrees, LINEUP.maxFacingDegrees),
    ),
  };
}

export function nearestIndex(position: number, count: number): number {
  return clamp(Math.round(position), 0, count - 1);
}

/** Where the lineup should settle after a drag, carrying some of the flick's momentum. */
export function snapTarget(position: number, velocityPerSecond: number, count: number): number {
  return nearestIndex(position + velocityPerSecond * LINEUP.momentumSeconds, count);
}
