import { describe, expect, it } from "vitest";
import {
  degreesFromDrag,
  frameForAngle,
  normalizeDegrees,
  snapDegrees,
  viewForAngle,
} from "./spin";

describe("normalizeDegrees", () => {
  it("maps any angle into the range [0, 360)", () => {
    expect(normalizeDegrees(0)).toBe(0);
    expect(normalizeDegrees(-90)).toBe(270);
    expect(normalizeDegrees(365)).toBe(5);
    expect(normalizeDegrees(720)).toBe(0);
    expect(normalizeDegrees(-0)).toBe(0);
  });
});

describe("frameForAngle", () => {
  it("shows frame 0 when facing the front", () => {
    expect(frameForAngle(0)).toBe(0);
  });

  it("rounds to the nearest frame", () => {
    expect(frameForAngle(7)).toBe(0);
    expect(frameForAngle(8)).toBe(1);
    expect(frameForAngle(14)).toBe(1);
  });

  it("wraps negative angles and angles near a full turn", () => {
    expect(frameForAngle(-15)).toBe(23);
    expect(frameForAngle(355)).toBe(0);
    expect(frameForAngle(-360 * 3 + 30)).toBe(2);
  });

  it("supports other frame counts", () => {
    expect(frameForAngle(90, 36)).toBe(9);
  });
});

describe("viewForAngle", () => {
  it("names the side of the garment facing the viewer", () => {
    expect(viewForAngle(0)).toBe("Front");
    expect(viewForAngle(-30)).toBe("Front");
    expect(viewForAngle(90)).toBe("Side");
    expect(viewForAngle(270)).toBe("Side");
    expect(viewForAngle(180)).toBe("Back");
  });

  it("treats the 45 and 135 degree boundaries consistently", () => {
    expect(viewForAngle(45)).toBe("Front");
    expect(viewForAngle(135)).toBe("Back");
    expect(viewForAngle(225)).toBe("Back");
    expect(viewForAngle(315)).toBe("Front");
  });
});

describe("degreesFromDrag", () => {
  it("converts a horizontal drag into a rotation", () => {
    expect(degreesFromDrag(200, 800)).toBe(90);
    expect(degreesFromDrag(-400, 800)).toBe(-180);
  });

  it("returns 0 when the drag distance for a full turn is not positive", () => {
    expect(degreesFromDrag(200, 0)).toBe(0);
  });
});

describe("snapDegrees", () => {
  it("snaps to the nearest rendered frame without normalizing", () => {
    expect(snapDegrees(20)).toBe(15);
    expect(snapDegrees(23)).toBe(30);
    expect(snapDegrees(-8)).toBe(-15);
    expect(snapDegrees(368)).toBe(375);
  });
});
