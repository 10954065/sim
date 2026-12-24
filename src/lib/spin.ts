/** Math for turning an image sequence like a turntable. */
import { SPIN_FRAME_COUNT } from "@/data/catalog";

export type View = "Front" | "Side" | "Back";

export function normalizeDegrees(degrees: number): number {
  return (((degrees % 360) + 360) % 360) + 0;
}

/** Frame to show for a rotation; frame i was shot at i * (360 / frameCount) degrees. */
export function frameForAngle(degrees: number, frameCount: number = SPIN_FRAME_COUNT): number {
  const step = 360 / frameCount;
  return Math.round(normalizeDegrees(degrees) / step) % frameCount;
}

export function viewForAngle(degrees: number): View {
  const angle = normalizeDegrees(degrees);
  if (angle <= 45 || angle >= 315) return "Front";
  if (angle >= 135 && angle <= 225) return "Back";
  return "Side";
}

/** Rotation produced by a horizontal drag, where pxPerTurn pixels make one full turn. */
export function degreesFromDrag(deltaPx: number, pxPerTurn: number): number {
  if (pxPerTurn <= 0) return 0;
  return (deltaPx / pxPerTurn) * 360;
}

/** Nearest angle that has a rendered frame, keeping the angle continuous for animation. */
export function snapDegrees(degrees: number, frameCount: number = SPIN_FRAME_COUNT): number {
  const step = 360 / frameCount;
  return Math.round(degrees / step) * step + 0;
}
