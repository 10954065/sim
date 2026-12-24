/**
 * Lifts each product's garment off its model (an "invisible mannequin" shot)
 * and writes a neutral grey version that the site recolors for every colorway.
 *
 *   npm run garments                          every product
 *   npm run garments -- --only=fleece-hoodie  one product
 *   npm run garments -- --debug=C:/tmp/masks  also write the raw masks there
 *
 * Needs the model cut-outs from `npm run cutout`. A clothing-segmentation model
 * (downloaded once from Hugging Face) finds the garment; everything runs locally.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline, RawImage, type ImageSegmentationPipeline } from "@huggingface/transformers";
import sharp from "sharp";
import { PRODUCTS, type Product } from "../src/data/catalog.ts";

type Label = "Upper-clothes" | "Pants" | "Skirt" | "Dress" | "Belt";

interface Extraction {
  /** Look whose model wears the cleanest example of this garment. */
  readonly from: string;
  readonly labels: readonly Label[];
  /** Keep only pixels whose hue falls in this range (degrees), e.g. to drop a top worn underneath. */
  readonly hue?: readonly [number, number];
  /** Repaint strongly colored pixels (0-1 saturation), e.g. jewellery lying on a grey tee. */
  readonly maxSaturation?: number;
}

interface Hang {
  /** Hook position and the width the hanger should span, as fractions of the image. */
  readonly x: number;
  readonly y: number;
  readonly span: number;
}

interface GarmentImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly hang: Hang;
}

interface Raster {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MODELS_DIR = join(ROOT, "public", "models");
const OUTPUT_DIR = join(ROOT, "public", "garments");
const MANIFEST = join(ROOT, "src", "data", "garment-images.json");
const SEGMENTATION_MODEL = "Xenova/segformer_b2_clothes";
const TOP_LABELS: readonly Label[] = ["Upper-clothes"];
const BOTTOM_LABELS: readonly Label[] = ["Pants", "Skirt", "Belt"];
const CLOSE_RADIUS = 0.006;
const WAISTBAND_SHARE = 0.85;
const MIN_PIECE_SHARE = 0.2;
const PADDING_PX = 8;

/** Where each garment is taken from; anything not listed uses its first colorway's model. */
const OVERRIDES: Readonly<Record<string, Partial<Extraction>>> = {
  // The navy tee is the only one not covered by hands; the other colors are recolored from it.
  "heavy-tee": { from: "look-06" },
  "straight-jeans": { from: "look-06" },
  // Keep the pink jacket and drop the white top worn under it.
  "cropped-zip": { hue: [300, 359] },
  // Paint out the necklace lying on the grey tee.
  "oversized-tee": { maxSaturation: 0.28 },
};

function extractionFor(product: Product): Extraction {
  const override = OVERRIDES[product.slug] ?? {};
  return {
    from: override.from ?? product.colorways[0].shot.lookId,
    labels: override.labels ?? (product.category === "tops" ? TOP_LABELS : BOTTOM_LABELS),
    hue: override.hue,
    maxSaturation: override.maxSaturation,
  };
}

async function readRgba(file: string): Promise<Raster> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
}

async function segment(segmenter: ImageSegmentationPipeline, file: string, labels: readonly Label[]): Promise<Uint8Array> {
  const flat = await sharp(file).flatten({ background: "#ffffff" }).png().toBuffer();
  const image = await RawImage.fromBlob(new Blob([new Uint8Array(flat)], { type: "image/png" }));
  const results = await segmenter(image);
  const masks = results.filter((result) => labels.includes(result.label as Label));
  if (masks.length === 0) throw new Error(`No ${labels.join("/")} found in ${file}`);
  const { width, height } = masks[0].mask;
  const union = new Uint8Array(width * height);
  for (const { mask } of masks) {
    for (let i = 0; i < union.length; i++) if (mask.data[i * mask.channels] > 127) union[i] = 1;
  }
  return union;
}

function saturationOf(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
}

function hueOf(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return -1;
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** Square-window dilation or erosion of a binary mask (separable, so it stays fast). */
function morph(mask: Uint8Array, width: number, height: number, radius: number, isDilate: boolean): Uint8Array {
  const pass = (source: Uint8Array, horizontal: boolean): Uint8Array => {
    const out = new Uint8Array(source.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let hit = !isDilate;
        for (let k = -radius; k <= radius; k++) {
          const xx = horizontal ? x + k : x;
          const yy = horizontal ? y : y + k;
          const inside = xx >= 0 && yy >= 0 && xx < width && yy < height && source[yy * width + xx] === 1;
          if (isDilate && inside) {
            hit = true;
            break;
          }
          if (!isDilate && !inside) {
            hit = false;
            break;
          }
        }
        out[y * width + x] = hit ? 1 : 0;
      }
    }
    return out;
  };
  return pass(pass(mask, true), false);
}

/** Fills hole pixels with the average color of their filled neighbours, ring by ring. */
function inpaint(rgba: Uint8ClampedArray, width: number, known: Uint8Array, holes: Uint8Array): void {
  let pending = holes.reduce((count, value) => count + value, 0);
  const isKnown = Uint8Array.from(known);
  for (let pass = 0; pending > 0 && pass < 400; pass++) {
    const filled: number[] = [];
    for (let i = 0; i < holes.length; i++) {
      if (!holes[i] || isKnown[i]) continue;
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (const offset of [-1, 1, -width, width, -width - 1, -width + 1, width - 1, width + 1]) {
        const j = i + offset;
        if (j < 0 || j >= holes.length || !isKnown[j]) continue;
        r += rgba[j * 4];
        g += rgba[j * 4 + 1];
        b += rgba[j * 4 + 2];
        n++;
      }
      if (n === 0) continue;
      rgba[i * 4] = r / n;
      rgba[i * 4 + 1] = g / n;
      rgba[i * 4 + 2] = b / n;
      filled.push(i);
    }
    for (const i of filled) isKnown[i] = 1;
    pending -= filled.length;
    if (filled.length === 0) break;
  }
}

/**
 * Keeps the large 8-connected regions (an open jacket has two halves) and drops
 * the stray specks the segmenter picked up.
 */
function mainComponents(mask: Uint8Array, width: number, height: number): Uint8Array {
  const labels = new Int32Array(mask.length);
  const queue = new Int32Array(mask.length);
  const sizes: number[] = [0];
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    next++;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    labels[start] = next;
    while (head < tail) {
      const i = queue[head++];
      const x = i % width;
      const y = (i - x) / width;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          const j = yy * width + xx;
          if (mask[j] && !labels[j]) {
            labels[j] = next;
            queue[tail++] = j;
          }
        }
      }
    }
    sizes.push(tail);
  }
  const minSize = Math.max(...sizes) * MIN_PIECE_SHARE;
  return Uint8Array.from(labels, (label) => (label > 0 && sizes[label] >= minSize ? 1 : 0));
}

/** Pixels not reachable from the image border without crossing the mask: holes fully inside the garment. */
function enclosedHoles(mask: Uint8Array, width: number, height: number): Uint8Array {
  const outside = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  let tail = 0;
  const push = (i: number) => {
    if (!mask[i] && !outside[i]) {
      outside[i] = 1;
      queue[tail++] = i;
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const x = i % width;
    if (x > 0) push(i - 1);
    if (x < width - 1) push(i + 1);
    if (i >= width) push(i - width);
    if (i < mask.length - width) push(i + width);
  }
  return Uint8Array.from(mask, (value, i) => (!value && !outside[i] ? 1 : 0));
}

/** Bottoms hang from a clean waistband: drop anything above the first full-width row. */
function trimToWaistband(mask: Uint8Array, width: number, height: number): void {
  const rowWidth = (y: number) => {
    let count = 0;
    for (let x = 0; x < width; x++) count += mask[y * width + x];
    return count;
  };
  let top = 0;
  while (top < height && rowWidth(top) === 0) top++;
  let bottom = height - 1;
  while (bottom > top && rowWidth(bottom) === 0) bottom--;
  const searchEnd = top + Math.round((bottom - top) * 0.3);
  let widest = 0;
  for (let y = top; y <= searchEnd; y++) widest = Math.max(widest, rowWidth(y));
  let waist = top;
  while (waist < searchEnd && rowWidth(waist) < widest * WAISTBAND_SHARE) waist++;
  mask.fill(0, 0, waist * width);
}

/**
 * Garment mask: segmentation ∩ the cut-out's alpha, optional hue filter, largest
 * region only, then holes fully enclosed by the garment (hands, fingers) filled.
 */
function garmentMask(model: Raster, segmentation: Uint8Array, extraction: Extraction, isBottom: boolean): { mask: Uint8Array; holes: Uint8Array } {
  const { data, width, height } = model;
  let raw: Uint8Array = new Uint8Array(width * height);
  for (let i = 0; i < raw.length; i++) {
    if (!segmentation[i] || data[i * 4 + 3] < 32) continue;
    if (extraction.hue) {
      const hue = hueOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      if (hue < extraction.hue[0] || hue > extraction.hue[1]) continue;
    }
    raw[i] = 1;
  }
  raw = mainComponents(raw, width, height);
  if (isBottom) trimToWaistband(raw, width, height);

  const radius = Math.max(2, Math.round(height * CLOSE_RADIUS));
  const closed = morph(morph(raw, width, height, radius, true), width, height, radius, false);
  const sealed = Uint8Array.from(raw, (value, i) => (value || (closed[i] && data[i * 4 + 3] > 32) ? 1 : 0));
  const enclosed = enclosedHoles(sealed, width, height);

  const holes = new Uint8Array(raw.length);
  const mask = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    const isFill = (sealed[i] && !raw[i]) || (enclosed[i] && data[i * 4 + 3] > 32);
    const isJewellery =
      raw[i] &&
      extraction.maxSaturation !== undefined &&
      saturationOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) > extraction.maxSaturation;
    holes[i] = isFill || isJewellery ? 1 : 0;
    mask[i] = raw[i] || holes[i] ? 1 : 0;
  }
  return { mask, holes };
}

function bounds(mask: Uint8Array, width: number, height: number) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) throw new Error("The garment mask is empty");
  const left = Math.max(0, minX - PADDING_PX);
  const top = Math.max(0, minY - PADDING_PX);
  return { left, top, width: Math.min(width, maxX + PADDING_PX + 1) - left, height: Math.min(height, maxY + PADDING_PX + 1) - top };
}

/** Maps luminance so mid-tones sit near white: multiplying by a color then gives that color with real folds. */
function neutralize(rgba: Uint8ClampedArray, mask: Uint8Array): void {
  const lum: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) lum.push(0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]);
  }
  const sorted = Float64Array.from(lum).sort();
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const [low, mid, high] = [at(0.02), at(0.5), at(0.98)];
  const map = (l: number): number => {
    if (l <= mid) return 0.36 + 0.5 * Math.max(0, (l - low) / Math.max(1, mid - low));
    return 0.86 + 0.14 * Math.min(1, (l - mid) / Math.max(1, high - mid));
  };
  for (let i = 0; i < mask.length; i++) {
    const l = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2];
    const v = Math.round(255 * map(l));
    rgba[i * 4] = v;
    rgba[i * 4 + 1] = v;
    rgba[i * 4 + 2] = v;
  }
}

/** Hook point and hanger span from the garment's outline. */
function measureHang(mask: Uint8Array, width: number, height: number, isTop: boolean): Hang {
  const rowWidth = (y: number): [number, number, number] => {
    let first = -1;
    let last = -1;
    for (let x = 0; x < width; x++) {
      if (!mask[y * width + x]) continue;
      if (first < 0) first = x;
      last = x;
    }
    return [first, last, first < 0 ? 0 : last - first];
  };
  let topRow = 0;
  while (topRow < height && rowWidth(topRow)[2] === 0) topRow++;
  let widest = 0;
  for (let y = topRow; y < height; y++) widest = Math.max(widest, rowWidth(y)[2]);
  // Tops hang from the shoulders: the first row at least 55% as wide as the garment.
  let hangRow = topRow;
  if (isTop) {
    while (hangRow < height && rowWidth(hangRow)[2] < widest * 0.55) hangRow++;
  } else {
    hangRow = topRow + Math.round(height * 0.01);
  }
  const [first, last, span] = rowWidth(hangRow);
  return {
    x: Number(((first + last) / 2 / width).toFixed(4)),
    y: Number((hangRow / height).toFixed(4)),
    span: Number((span / width).toFixed(4)),
  };
}

async function writeMask(file: string, mask: Uint8Array, width: number, height: number) {
  const pixels = Buffer.from(mask.map((value) => value * 255));
  await sharp(pixels, { raw: { width, height, channels: 1 } }).png().toFile(file);
}

async function extract(segmenter: ImageSegmentationPipeline, product: Product, debugDir?: string): Promise<GarmentImage> {
  const extraction = extractionFor(product);
  const modelFile = join(MODELS_DIR, `${extraction.from}.webp`);
  const model = await readRgba(modelFile);
  const segmentation = await segment(segmenter, modelFile, extraction.labels);
  const { mask: fullMask, holes } = garmentMask(model, segmentation, extraction, product.category === "bottoms");
  // Shave one pixel off the outline: it carries a light fringe from the photo's original background.
  const mask = morph(fullMask, model.width, model.height, 1, false);

  const rgba = Uint8ClampedArray.from(model.data);
  inpaint(rgba, model.width, mask.map((value, i) => (value && !holes[i] ? 1 : 0)), holes);
  neutralize(rgba, mask);
  for (let i = 0; i < mask.length; i++) rgba[i * 4 + 3] = mask[i] ? model.data[i * 4 + 3] || 255 : 0;
  for (let i = 0; i < mask.length; i++) if (holes[i]) rgba[i * 4 + 3] = 255;

  const box = bounds(mask, model.width, model.height);
  const cropped = new Uint8Array(box.width * box.height);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) cropped[y * box.width + x] = mask[(y + box.top) * model.width + x + box.left];
  }
  const hang = measureHang(cropped, box.width, box.height, product.category === "tops");

  const output = await sharp(Buffer.from(rgba), { raw: { width: model.width, height: model.height, channels: 4 } })
    .extract(box)
    .webp({ quality: 88, alphaQuality: 95, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  await writeFile(join(OUTPUT_DIR, `${product.slug}.webp`), output.data);

  if (debugDir) {
    await mkdir(debugDir, { recursive: true });
    await writeMask(join(debugDir, `${product.slug}-segmentation.png`), segmentation, model.width, model.height);
    await writeMask(join(debugDir, `${product.slug}-holes.png`), holes, model.width, model.height);
  }
  return { src: `/garments/${product.slug}.webp`, width: output.info.width, height: output.info.height, hang };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const value = (name: string) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const only = value("only");
  const debugDir = value("debug");
  const products = PRODUCTS.filter((product) => !only || product.slug === only);
  if (products.length === 0) throw new Error(`No product has the slug "${only}"`);

  await mkdir(OUTPUT_DIR, { recursive: true });
  let manifest: Record<string, GarmentImage> = {};
  try {
    manifest = JSON.parse(await readFile(MANIFEST, "utf8")) as Record<string, GarmentImage>;
  } catch {
    manifest = {};
  }

  const segmenter = await pipeline("image-segmentation", SEGMENTATION_MODEL);
  for (const product of products) {
    const started = performance.now();
    const image = await extract(segmenter, product, debugDir);
    manifest = { ...manifest, [product.slug]: image };
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    process.stdout.write(`${product.slug}: ${image.width}x${image.height} in ${seconds}s\n`);
  }

  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`Garment extraction failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
});
