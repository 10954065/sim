import { describe, expect, it } from "vitest";
import { LINEUP, figureLayout, nearestIndex, snapTarget } from "./lineup";

const SPACING = 240;

describe("figureLayout", () => {
  it("keeps the active figure centered, full size, sharp and facing forward", () => {
    expect(figureLayout(0, SPACING)).toEqual({
      x: 0,
      y: 0,
      scale: 1,
      opacity: 1,
      blur: 0,
      zIndex: 100,
      facingDegrees: 0,
    });
  });

  it("mirrors figures on either side of the active one", () => {
    const left = figureLayout(-2, SPACING);
    const right = figureLayout(2, SPACING);
    expect(left.x).toBeCloseTo(-right.x);
    expect(left.scale).toBe(right.scale);
    expect(left.opacity).toBe(right.opacity);
    expect(left.facingDegrees).toBe(-right.facingDegrees);
  });

  it("shrinks, fades, blurs, raises and sends figures back with distance", () => {
    const near = figureLayout(1, SPACING);
    const far = figureLayout(2, SPACING);
    expect(far.scale).toBeLessThan(near.scale);
    expect(far.opacity).toBeLessThan(near.opacity);
    expect(far.blur).toBeGreaterThan(near.blur);
    expect(far.y).toBeLessThan(near.y);
    expect(far.zIndex).toBeLessThan(near.zIndex);
  });

  it("compresses the gaps beyond the first neighbour", () => {
    const first = figureLayout(1, SPACING).x;
    const second = figureLayout(2, SPACING).x;
    expect(first).toBe(SPACING);
    expect(second - first).toBeLessThan(first);
  });

  it("turns side figures toward the centre", () => {
    expect(figureLayout(1, SPACING).facingDegrees).toBeLessThan(0);
    expect(figureLayout(-1, SPACING).facingDegrees).toBeGreaterThan(0);
  });

  it("caps the depth effects for figures far away", () => {
    const far = figureLayout(10, SPACING);
    expect(far.opacity).toBe(0);
    expect(far.scale).toBe(figureLayout(LINEUP.maxDepth, SPACING).scale);
    expect(Math.abs(far.facingDegrees)).toBe(LINEUP.maxFacingDegrees);
  });
});

describe("nearestIndex", () => {
  it("rounds to the closest figure within the lineup", () => {
    expect(nearestIndex(2.4, 7)).toBe(2);
    expect(nearestIndex(2.6, 7)).toBe(3);
    expect(nearestIndex(-1, 7)).toBe(0);
    expect(nearestIndex(9, 7)).toBe(6);
  });
});

describe("snapTarget", () => {
  it("lands on the nearest figure after a slow release", () => {
    expect(snapTarget(3.2, 0, 7)).toBe(3);
  });

  it("carries momentum from a fast flick", () => {
    expect(snapTarget(3.2, 8, 7)).toBeGreaterThan(3);
    expect(snapTarget(3.2, -8, 7)).toBeLessThan(3);
  });

  it("never leaves the lineup", () => {
    expect(snapTarget(6, 50, 7)).toBe(6);
    expect(snapTarget(0, -50, 7)).toBe(0);
  });
});
