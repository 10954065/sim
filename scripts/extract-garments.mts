/**
 * Lifts each product's garment off its photo (an "invisible mannequin" shot),
 * front and back where a back photo exists, and writes neutral grey cut-outs
 * that the site recolors for every colorway.
 *
 *   npm run garments                          every product
 *   npm run garments -- --only=fleece-hoodie  one product (or several, comma-separated)
 *   npm run garments -- --debug=C:/tmp/masks  also write the raw masks there
 *
 * Photos come from each product's photos in src/data/catalog.ts and are used at
 * full resolution. A clothing-segmentation model (downloaded once from Hugging
 * Face) finds the garment; background removal and segmentation run locally.
 */
import { execFile } from "node:child_process";
import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { pipeline, RawImage, type ImageSegmentationPipeline } from "@huggingface/transformers";
import sharp from "sharp";
import { BASE_PRODUCTS, LOOKS, type Category, type GarmentView, type Product } from "../src/data/catalog.ts";
import { parseProductSpec } from "../src/lib/product-spec.ts";
import { ROOT, rasterImage, readRaster, type Raster } from "./lib/photos.mts";

type Label = "Upper-clothes" | "Pants" | "Skirt" | "Dress" | "Belt";

interface Tuning {
  readonly labels: readonly Label[];
  readonly standIns: readonly Label[];
  /** Drop pale, colorless pixels (a white top worn underneath), smoothed into one clean region. */
  readonly dropPale?: boolean;
}

interface Hang {
  readonly x: number;
  readonly y: number;
  readonly span: number;
}

interface GarmentImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly hang: Hang;
  readonly tint: boolean;
  readonly tintMask?: string;
}

type GarmentViews = { front: GarmentImage; back?: GarmentImage };

const OUTPUT_DIR = join(ROOT, "public", "garments");
const MANIFEST = join(ROOT, "src", "data", "garment-images.json");
const SEGMENTATION_MODEL = "Xenova/segformer_b2_clothes";
/** What the segmenter calls each category. A dress on a hanger is often read as a top plus a skirt. */
const CATEGORY_LABELS: Readonly<Record<Category, readonly Label[]>> = {
  tops: ["Upper-clothes"],
  bottoms: ["Pants", "Skirt", "Belt"],
  dresses: ["Dress", "Upper-clothes", "Skirt", "Belt"],
};
/** Labels used instead when the segmenter calls more of the photo by them: it often reads a skirt as a dress. */
const STAND_IN_LABELS: Readonly<Record<Category, readonly Label[]>> = {
  tops: [],
  bottoms: ["Dress"],
  dresses: [],
};
const PRODUCTS_DIR = join(ROOT, "products");
const GENERATED = join(ROOT, "src", "data", "added-products.ts");
/** A photo counts as "worn" when this share of the cut-out is a person's face, hair or limbs. */
const PERSON_LABELS = new Set(["Face", "Hair", "Left-arm", "Right-arm", "Left-leg", "Right-leg"]);
const PERSON_SHARE = 0.01;
/** In a single-garment photo, recolor only the clothing when it covers this share of the cut-out. */
const PARTIAL_TINT = [0.35, 0.96] as const;
/** How far (share of photo height) the recolored region may grow past the segmenter's outline. */
const TINT_REACH = 0.006;
/** Width of the soft, anti-aliased outline (px) kept from the cut-out; inside it a worn garment is opaque. */
const EDGE_PX = 2;

/** Never filled in: a face inside a hood is the hood's opening. Hair over a collar is painted over. */
const OPEN_LABELS = new Set(["Face", "Sunglasses"]);
const CLOSE_RADIUS = 0.006;
const WAISTBAND_SHARE = 0.85;
const MIN_PIECE_SHARE = 0.2;
const PADDING_PX = 8;
const MAX_OUTPUT_HEIGHT = 1500;
const CUTOUT_CACHE = join(ROOT, ".cache", "cutouts");
const CUTOUT_WORKER = join(ROOT, "scripts", "lib", "cutout-worker.mts");
const run = promisify(execFile);

/**
 * The person cut out of a photo. Background removal runs in its own process
 * (its ONNX runtime clashes with the segmenter's) and is cached on disk.
 */
async function personFor(source: string): Promise<Raster> {
  const cached = join(CUTOUT_CACHE, `${source.replace(/[^a-z0-9]+/gi, "-")}.png`);
  try {
    await access(cached);
  } catch {
    await run(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", CUTOUT_WORKER, source, cached], {
      cwd: ROOT,
      maxBuffer: 16 * 1024 * 1024,
    });
  }
  return readRaster(cached);
}

const TUNING: Readonly<Record<string, Partial<Tuning>>> = {
  // Keep the pink jacket and drop the white top worn under it.
  "cropped-zip": { dropPale: true },
};

function tuningFor(product: Product): Tuning {
  const override = TUNING[product.slug] ?? {};
  return {
    labels: override.labels ?? CATEGORY_LABELS[product.category],
    standIns: override.standIns ?? STAND_IN_LABELS[product.category],
    dropPale: override.dropPale,
  };
}

function sourceFor(product: Product, view: GarmentView): string | undefined {
  const photo = product.photos[view];
  if (!photo) return undefined;
  if (!photo.source.startsWith("look:")) return photo.source;
  const look = LOOKS.find((candidate) => candidate.id === photo.source.slice("look:".length));
  if (!look) throw new Error(`${product.slug} ${view} photo points at unknown ${photo.source}`);
  return look.photo.source;
}

async function segment(segmenter: ImageSegmentationPipeline, person: Raster, { labels, standIns }: Tuning) {
  const flat = await rasterImage(person).flatten({ background: "#ffffff" }).png().toBuffer();
  const image = await RawImage.fromBlob(new Blob([new Uint8Array(flat)], { type: "image/png" }));
  const results = await segmenter(image);
  const size = person.width * person.height;
  const target = new Uint8Array(size);
  const standIn = new Uint8Array(size);
  const open = new Uint8Array(size);
  let personPixels = 0;
  for (const { label, mask } of results) {
    const isPerson = PERSON_LABELS.has(label ?? "");
    const into = labels.includes(label as Label)
      ? target
      : standIns.includes(label as Label)
        ? standIn
        : OPEN_LABELS.has(label ?? "")
          ? open
          : null;
    for (let i = 0; i < size; i++) {
      if (mask.data[i * mask.channels] <= 127) continue;
      if (into) into[i] = 1;
      if (isPerson && person.data[i * 4 + 3] > 32) personPixels++;
    }
  }
  let opaque = 0;
  for (let i = 0; i < size; i++) if (person.data[i * 4 + 3] > 32) opaque++;
  const area = (mask: Uint8Array) => mask.reduce((sum, value) => sum + value, 0);
  const garment = area(standIn) > area(target) ? Uint8Array.from(target, (value, i) => value | standIn[i]) : target;
  return { target: garment, open, personShare: personPixels / Math.max(1, opaque) };
}

function isPale(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const saturation = max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
  return saturation < 0.25 && 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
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

/** Keeps the large 8-connected regions (an open jacket has two halves), dropping stray specks. */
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
 * Garment mask, the holes to paint over (hands, fingers; faces and hair stay open), and the
 * solid pixels: the inside of the garment, made opaque even where the background removal
 * mistook pale fabric (white polka dots, a white print) for background.
 */
function garmentMask(person: Raster, target: Uint8Array, open: Uint8Array, tuning: Tuning, isBottom: boolean) {
  const { data, width, height } = person;
  // A pale top worn underneath must stay empty, never be filled back in. Smooth it so
  // highlights on the garment and reflections on the top do not leave speckles.
  let rejected: Uint8Array = new Uint8Array(width * height);
  if (tuning.dropPale) {
    for (let i = 0; i < rejected.length; i++) {
      if (target[i] && isPale(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) rejected[i] = 1;
    }
    const smooth = Math.max(2, Math.round(height * 0.008));
    rejected = morph(morph(rejected, width, height, smooth, false), width, height, smooth, true);
    rejected = morph(morph(rejected, width, height, smooth * 2, true), width, height, smooth * 2, false);
  }
  let raw: Uint8Array = new Uint8Array(width * height);
  for (let i = 0; i < raw.length; i++) {
    if (target[i] && !rejected[i] && data[i * 4 + 3] >= 32) raw[i] = 1;
  }
  raw = mainComponents(raw, width, height);
  if (isBottom) trimToWaistband(raw, width, height);

  const radius = Math.max(2, Math.round(height * CLOSE_RADIUS));
  const closed = morph(morph(raw, width, height, radius, true), width, height, radius, false);
  const sealed = Uint8Array.from(raw, (value, i) => (value || (closed[i] && data[i * 4 + 3] > 32) ? 1 : 0));
  const enclosed = enclosedHoles(sealed, width, height);

  const holes = new Uint8Array(raw.length);
  const restored = new Uint8Array(raw.length);
  const mask = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    const isKept = !open[i] && !rejected[i];
    const isFill = isKept && ((sealed[i] && !raw[i]) || (enclosed[i] && data[i * 4 + 3] > 32));
    // The segmenter says garment but the background removal left it see-through: keep its own colors.
    const isRestored = isKept && !isFill && enclosed[i] && target[i] === 1;
    holes[i] = isFill ? 1 : 0;
    restored[i] = isRestored ? 1 : 0;
    mask[i] = raw[i] || holes[i] || restored[i] ? 1 : 0;
  }
  // Shave one pixel off the outline: it carries a light fringe from the photo's background.
  const shaved = morph(mask, width, height, 1, false);
  const inside = morph(shaved, width, height, EDGE_PX, false);
  const solid = Uint8Array.from(shaved, (value, i) => (value && (inside[i] || restored[i]) ? 1 : 0));
  return { mask: shaved, holes, solid };
}

/** Fills hole pixels with the average color of their filled neighbours, ring by ring. */
function inpaint(rgba: Uint8ClampedArray, width: number, known: Uint8Array, holes: Uint8Array): void {
  const isKnown = Uint8Array.from(known);
  for (let pass = 0; pass < 600; pass++) {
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
    if (filled.length === 0) break;
    for (const i of filled) isKnown[i] = 1;
  }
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
    if (!mask[i]) continue;
    const v = Math.round(255 * map(0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]));
    rgba[i * 4] = v;
    rgba[i * 4 + 1] = v;
    rgba[i * 4 + 2] = v;
  }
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

/**
 * Hook point and hanger span from the garment's outline. When the photo shows its own
 * hanger, x is the hook's tip (the top of the cut-out), so the garment swings from it.
 */
function measureHang(mask: Uint8Array, width: number, height: number, isTop: boolean, hasOwnHanger: boolean): Hang {
  const row = (y: number): [number, number, number] => {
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
  while (topRow < height && row(topRow)[2] === 0) topRow++;
  let widest = 0;
  for (let y = topRow; y < height; y++) widest = Math.max(widest, row(y)[2]);
  let hangRow = isTop ? topRow : topRow + Math.round(height * 0.01);
  // Tops hang from the shoulders: the first row at least 55% as wide as the garment.
  if (isTop) while (hangRow < height && row(hangRow)[2] < widest * 0.55) hangRow++;
  const [first, last, span] = row(hangRow);
  const [hookFirst, hookLast] = row(topRow);
  const x = hasOwnHanger ? (hookFirst + hookLast) / 2 : (first + last) / 2;
  return {
    x: Number((x / width).toFixed(4)),
    y: Number((hangRow / height).toFixed(4)),
    span: Number((span / width).toFixed(4)),
  };
}

async function writeMask(file: string, mask: Uint8Array, width: number, height: number) {
  await sharp(Buffer.from(mask.map((value) => value * 255)), { raw: { width, height, channels: 1 } }).png().toFile(file);
}

async function extract(
  segmenter: ImageSegmentationPipeline,
  product: Product,
  view: GarmentView,
  source: string,
  debugDir?: string,
): Promise<GarmentImage> {
  const tuning = tuningFor(product);
  const isBottom = product.category === "bottoms";
  const person = await personFor(source);
  const { target, open, personShare } = await segment(segmenter, person, tuning);
  // A garment photographed on its own hanger is never worn, whatever its print looks like to the segmenter.
  const isWorn = product.hanger !== false && personShare >= PERSON_SHARE;
  if (isWorn && !target.some((value) => value === 1)) throw new Error(`No ${tuning.labels.join("/")} found on the model`);
  // Worn: lift the garment off the person. On its own: the whole cut-out is the garment (plus any hanger).
  const { mask, holes, solid } = isWorn
    ? garmentMask(person, target, open, tuning, isBottom)
    : singleGarmentMask(person);

  const rgba = Uint8ClampedArray.from(person.data);
  if (isWorn) inpaint(rgba, person.width, mask.map((value, i) => (value && !holes[i] ? 1 : 0)), holes);
  const isTinted = product.recolor !== false;
  const hasOwnHanger = product.hanger === false && !isWorn;
  const tintRegion = isTinted
    ? tintRegionFor(mask, target, { isWorn, hasOwnHanger, width: person.width, height: person.height })
    : null;
  if (tintRegion) neutralize(rgba, tintRegion);
  for (let i = 0; i < mask.length; i++) {
    rgba[i * 4 + 3] = !mask[i] ? 0 : holes[i] || solid[i] ? 255 : person.data[i * 4 + 3];
  }

  const box = bounds(mask, person.width, person.height);
  const cropped = new Uint8Array(box.width * box.height);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) cropped[y * box.width + x] = mask[(y + box.top) * person.width + x + box.left];
  }
  const hang = measureHang(cropped, box.width, box.height, !isBottom, hasOwnHanger);

  const output = await rasterImage({ data: rgba, width: person.width, height: person.height })
    .extract(box)
    .resize({ height: MAX_OUTPUT_HEIGHT, withoutEnlargement: true })
    .webp({ quality: 90, alphaQuality: 95, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  const name = `${product.slug}-${view}`;
  await writeFile(join(OUTPUT_DIR, `${name}.webp`), output.data);
  let tintMask: string | undefined;
  if (tintRegion && tintRegion !== mask) {
    const alpha = new Uint8ClampedArray(person.width * person.height * 4);
    for (let i = 0; i < tintRegion.length; i++) {
      alpha.fill(255, i * 4, i * 4 + 3);
      alpha[i * 4 + 3] = tintRegion[i] ? 255 : 0;
    }
    await rasterImage({ data: alpha, width: person.width, height: person.height })
      .extract(box)
      .resize({ height: MAX_OUTPUT_HEIGHT, withoutEnlargement: true })
      .webp({ quality: 80, alphaQuality: 90 })
      .toFile(join(OUTPUT_DIR, `${name}-tint.webp`));
    tintMask = `/garments/${name}-tint.webp`;
  }
  process.stdout.write(`  ${name}: ${isWorn ? "worn by a model" : "on its own"}${tintMask ? ", recoloring the garment only" : ""}\n`);

  if (debugDir) {
    await mkdir(debugDir, { recursive: true });
    await writeMask(join(debugDir, `${name}-mask.png`), mask, person.width, person.height);
    await writeMask(join(debugDir, `${name}-holes.png`), holes, person.width, person.height);
  }
  return {
    src: `/garments/${name}.webp`,
    width: output.info.width,
    height: output.info.height,
    hang,
    tint: isTinted,
    ...(tintMask ? { tintMask } : {}),
  };
}

/**
 * A garment photographed on its own: the cut-out minus stray specks, edges shaved by a pixel.
 * Its see-through parts (mesh, gaps between straps and hanger) stay see-through.
 */
function singleGarmentMask(person: Raster): { mask: Uint8Array; holes: Uint8Array; solid: Uint8Array } {
  const { data, width, height } = person;
  const opaque = Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] >= 32 ? 1 : 0));
  const none = new Uint8Array(width * height);
  return { mask: morph(mainComponents(opaque, width, height), width, height, 1, false), holes: none, solid: none };
}

/**
 * The pixels to recolor. Worn garments: all of them. Single garments: only what the
 * segmenter calls clothing when the photo also shows a hanger or props (always, when
 * the product says the photo has its own hanger), else everything.
 */
function tintRegionFor(
  mask: Uint8Array,
  clothing: Uint8Array,
  { isWorn, hasOwnHanger, width, height }: { isWorn: boolean; hasOwnHanger: boolean; width: number; height: number },
): Uint8Array {
  if (isWorn) return mask;
  let inMask = 0;
  let clothed = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    inMask++;
    if (clothing[i]) clothed++;
  }
  const share = clothed / Math.max(1, inMask);
  if (share < PARTIAL_TINT[0] || (share > PARTIAL_TINT[1] && !hasOwnHanger)) return mask;
  const region = clothingRegion(clothing, width, height);
  return Uint8Array.from(mask, (value, i) => (value && region[i] ? 1 : 0));
}

/** The segmenter's outline of the clothing is coarse: fill its holes and let it reach the cut-out's edge. */
function clothingRegion(clothing: Uint8Array, width: number, height: number): Uint8Array {
  const holes = enclosedHoles(clothing, width, height);
  const solid = Uint8Array.from(clothing, (value, i) => (value || holes[i] ? 1 : 0));
  return morph(solid, width, height, Math.max(2, Math.round(height * TINT_REACH)), true);
}

/** Garments added through products/<slug>/product.json. */
async function loadAddedProducts(): Promise<Product[]> {
  let folders: string[];
  try {
    // Folders starting with "_" (like _template) are examples, not products.
    folders = (await readdir(PRODUCTS_DIR, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_") && !entry.name.startsWith("."))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const taken = new Set(BASE_PRODUCTS.map((product) => product.slug));
  const added: Product[] = [];
  for (const folder of folders.sort()) {
    const specFile = join(PRODUCTS_DIR, folder, "product.json");
    let raw: unknown;
    try {
      raw = JSON.parse(await readFile(specFile, "utf8"));
    } catch (error: unknown) {
      throw new Error(`products/${folder}/product.json could not be read: ${error instanceof Error ? error.message : String(error)}`);
    }
    const product = parseProductSpec(raw, folder);
    if (taken.has(product.slug)) throw new Error(`products/${folder}: a product called "${product.slug}" already exists`);
    taken.add(product.slug);
    added.push(product);
  }
  return added;
}

async function writeAddedProducts(products: readonly Product[]): Promise<void> {
  const header = `// Generated by \`npm run garments\` from the products/ folder. Do not edit by hand:
// add or change a garment in products/<slug>/product.json and run the command again.
import type { Product } from "./catalog.ts";
`;
  await writeFile(GENERATED, `${header}\nexport const ADDED_PRODUCTS: readonly Product[] = ${JSON.stringify(products, null, 2)};\n`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const value = (name: string) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const only = value("only")?.split(",").filter(Boolean);
  const debugDir = value("debug");
  const added = await loadAddedProducts();
  await writeAddedProducts(added);
  const allProducts = [...BASE_PRODUCTS, ...added];
  const unknown = only?.filter((slug) => !allProducts.some((product) => product.slug === slug)) ?? [];
  if (unknown.length > 0) throw new Error(`No product has the slug "${unknown.join('", "')}"`);
  const products = allProducts.filter((product) => !only || only.includes(product.slug));

  await mkdir(OUTPUT_DIR, { recursive: true });
  let manifest: Record<string, GarmentViews> = {};
  try {
    manifest = JSON.parse(await readFile(MANIFEST, "utf8")) as Record<string, GarmentViews>;
  } catch {
    manifest = {};
  }

  const segmenter = await pipeline("image-segmentation", SEGMENTATION_MODEL);
  const failures: string[] = [];
  for (const product of products) {
    try {
      manifest = { ...manifest, [product.slug]: await extractViews(segmenter, product, debugDir) };
    } catch (error: unknown) {
      // One unusable photo should not stop the rest: report it and carry on.
      failures.push(`${product.slug}: ${error instanceof Error ? error.message : String(error)}`);
      process.stderr.write(`${product.slug} failed: ${failures.at(-1)}\n`);
    }
  }

  const known = new Set(allProducts.map((product) => product.slug));
  const sorted = Object.fromEntries(
    Object.entries(manifest)
      .filter(([slug]) => known.has(slug))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  await writeFile(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
  if (failures.length > 0) {
    throw new Error(`${failures.length} garment(s) could not be cut out; the others were saved:\n- ${failures.join("\n- ")}`);
  }
}

async function extractViews(segmenter: ImageSegmentationPipeline, product: Product, debugDir?: string): Promise<GarmentViews> {
  const views: Partial<GarmentViews> = {};
  for (const view of ["front", "back"] as const) {
    const source = sourceFor(product, view);
    if (!source) continue;
    const started = performance.now();
    views[view] = await extract(segmenter, product, view, source, debugDir);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    process.stdout.write(`${product.slug} ${view}: ${views[view]?.width}x${views[view]?.height} in ${seconds}s\n`);
  }
  if (!views.front) throw new Error("it has no front photo");
  return { front: views.front, ...(views.back ? { back: views.back } : {}) };
}

main().catch((error: unknown) => {
  process.stderr.write(`Garment extraction failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
});
