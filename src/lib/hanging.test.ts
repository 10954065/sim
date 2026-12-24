import { describe, expect, it } from "vitest";
import { HANGERS, hangLayout, type GarmentGeometry } from "./hanging";

const tee: GarmentGeometry = { width: 400, height: 600, hang: { x: 0.5, y: 0.08, span: 0.8 } };
const pants: GarmentGeometry = { width: 360, height: 860, hang: { x: 0.5, y: 0.01, span: 0.9 } };

describe("hangLayout", () => {
  it("raises the box so the hook sits at the very top", () => {
    const layout = hangLayout(tee, "shoulder");
    expect(layout.origin.y).toBeCloseTo(0, 5);
    expect(layout.garment.top).toBeGreaterThan(0);
    expect(layout.garment.top + layout.garment.height).toBeCloseTo(1, 5);
  });

  it("centres the hanger on the hang point and spans the shoulders", () => {
    const layout = hangLayout(tee, "shoulder");
    expect(layout.hanger.left + layout.hanger.width / 2).toBeCloseTo(0.5, 5);
    expect(layout.hanger.width).toBeCloseTo(0.8 * HANGERS.shoulder.spanScale, 5);
    expect(layout.origin.x).toBeCloseTo(0.5, 5);
  });

  it("puts the shoulder line of the hanger on the garment's shoulders", () => {
    const layout = hangLayout(tee, "shoulder");
    const { viewHeight, viewWidth, line } = HANGERS.shoulder;
    const hangerHeightInBox = layout.hanger.width * (viewHeight / viewWidth) * layout.aspect;
    const shoulderInBox = layout.garment.top + tee.hang.y * layout.garment.height;
    expect(layout.hanger.top + hangerHeightInBox * (line / viewHeight)).toBeCloseTo(shoulderInBox, 5);
  });

  it("keeps the box's aspect ratio consistent with the garment plus the hook", () => {
    const layout = hangLayout(tee, "shoulder");
    expect(layout.aspect).toBeCloseTo((tee.width / tee.height) * layout.garment.height, 5);
  });

  it("hangs a garment photographed on its own hanger from the top of the photo", () => {
    const dress: GarmentGeometry = { width: 500, height: 900, hang: { x: 0.48, y: 0.12, span: 0.7 } };
    const layout = hangLayout(dress, "own");
    expect(layout.aspect).toBeCloseTo(500 / 900, 5);
    expect(layout.garment).toEqual({ top: 0, height: 1 });
    expect(layout.origin).toEqual({ x: 0.48, y: 0 });
    expect(layout.tag.left).toBeGreaterThan(layout.origin.x);
    expect(layout.tag.top).toBeCloseTo(0.12, 5);
  });

  it("hangs bottoms from a clip hanger at the waistband", () => {
    const layout = hangLayout(pants, "clip");
    expect(layout.origin.y).toBeCloseTo(0, 5);
    expect(layout.hanger.width).toBeCloseTo(0.9 * HANGERS.clip.spanScale, 5);
    expect(layout.tag.left).toBeGreaterThan(layout.origin.x);
  });
});
