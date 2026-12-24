/**
 * Geometry for a garment hanging on a hanger. Everything is returned as
 * fractions of one box that holds the garment plus the hook above it, so the
 * whole thing scales with plain CSS percentages.
 */

/** A hanger the site draws: shoulder for tops and dresses, clip for bottoms. */
export type DrawnHanger = "shoulder" | "clip";
/** "own" when the photo already shows the garment on its hanger, hook at the top of the image. */
export type HangerKind = DrawnHanger | "own";

export interface GarmentGeometry {
  readonly width: number;
  readonly height: number;
  /** Hook point and hanger span as fractions of the garment image. */
  readonly hang: { readonly x: number; readonly y: number; readonly span: number };
}

export interface HangLayout {
  /** Width / height of the whole box. */
  readonly aspect: number;
  /** Garment image position, as fractions of the box height (it always fills the width). */
  readonly garment: { readonly top: number; readonly height: number };
  /** Hanger artwork position: left and width as fractions of box width, top of box height. */
  readonly hanger: { readonly left: number; readonly top: number; readonly width: number };
  /** Top of the hook, the point the garment swings around. */
  readonly origin: { readonly x: number; readonly y: number };
  /** Where a price tag string attaches. */
  readonly tag: { readonly left: number; readonly top: number };
}

/** Hanger artwork measurements in SVG view-box units (see hanging-garment.tsx). */
export const HANGERS = {
  shoulder: { viewWidth: 120, viewHeight: 58, hookTop: 1.5, line: 53, spanScale: 1.04 },
  clip: { viewWidth: 120, viewHeight: 62, hookTop: 1.5, line: 42, spanScale: 1.06 },
} as const;

/** The photo's own hanger: the hook is the top of the image, so the box is just the photo. */
function ownHangerLayout(image: GarmentGeometry): HangLayout {
  const { x, y, span } = image.hang;
  return {
    aspect: image.width / image.height,
    garment: { top: 0, height: 1 },
    hanger: { left: x - span / 2, top: y, width: span },
    origin: { x, y: 0 },
    tag: { left: x + span * 0.42, top: y },
  };
}

export function hangLayout(image: GarmentGeometry, kind: HangerKind): HangLayout {
  if (kind === "own") return ownHangerLayout(image);
  const spec = HANGERS[kind];
  // Work in units of the garment's width.
  const garmentHeight = image.height / image.width;
  const hangerWidth = image.hang.span * spec.spanScale;
  const hangerHeight = hangerWidth * (spec.viewHeight / spec.viewWidth);
  const hangerTop = image.hang.y * garmentHeight - hangerHeight * (spec.line / spec.viewHeight);
  const hookTop = hangerTop + hangerHeight * (spec.hookTop / spec.viewHeight);
  const above = Math.max(0, -hookTop);
  const total = above + garmentHeight;

  return {
    aspect: 1 / total,
    garment: { top: above / total, height: garmentHeight / total },
    hanger: {
      left: image.hang.x - hangerWidth / 2,
      top: (above + hangerTop) / total,
      width: hangerWidth,
    },
    origin: { x: image.hang.x, y: (above + hookTop) / total },
    tag: {
      left: image.hang.x + hangerWidth * 0.42,
      top: (above + image.hang.y * garmentHeight) / total,
    },
  };
}
