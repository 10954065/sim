/**
 * Lifts each product's garment off its photo and writes the cut-out the site hangs
 * on its rails, front and back where a back photo exists. Garments are photographed
 * on their own, the way they look in a shop: on a hanger, or laid flat. Recolorable
 * garments are written in neutral grey, which the site multiplies by each colorway.
 *
 *   npm run garments                              every product
 *   npm run garments -- --only=linen-blazer       one product (or several, comma-separated)
 *   npm run garments -- --debug=C:/tmp/masks      also write the raw masks there
 *
 * Products come from products/<slug>/product.json. Background removal and a
 * clothing-segmentation model (downloaded once from Hugging Face) run locally.
 */
import { execFile } from "node:child_process";
import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { pipeline, RawImage, type ImageSegmentationPipeline } from "@huggingface/transformers";
import sharp from "sharp";
import type { Category, GarmentView, Product } from "../src/data/catalog.ts";
import { parseProductSpec } from "../src/lib/product-spec.ts";
import { ROOT, rasterImage, readRaster, type Raster } from "./lib/photos.mts";

type Label = "Upper-clothes" | "Pants" | "Skirt" | "Dress" | "Belt";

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
const PRODUCTS_DIR = join(ROOT, "products");
const GENERATED = join(ROOT, "src", "data", "added-products.ts");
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
/** Warn when this share of the cut-out looks like a person: garments should be photographed on their own. */
const PERSON_LABELS = new Set(["Face", "Hair", "Left-arm", "Right-arm", "Left-leg", "Right-leg"]);
const WORN_WARNING_SHARE = 0.05;
/** In a single-garment photo, recolor only the clothing when it covers this share of the cut-out. */
const PARTIAL_TINT = [0.35, 0.96] as const;
/** How far (share of photo height) the recolored region may grow past the segmenter's outline. */
const TINT_REACH = 0.006;
/**
 * A cast shadow is see-through (alpha below this), darker than a pale hanger against a pale
 * wall (luminance below this), and at least this thick (share of photo height).
 */
const SHADOW_ALPHA = 200;
const SHADOW_MAX_LUMINANCE = 190;
const SHADOW_THICKNESS = 0.004;
const MIN_PIECE_SHARE = 0.2;
/** A garment hangs from its shoulders (or its hanger's bar): the first row this share as wide as its widest. */
const SHOULDER_SHARE = 0.55;
/** A drawn clip grips the waistband: the first row this share as wide, below any tie or tilted corner. */
const WAISTBAND_SHARE = 0.35;
const PADDING_PX = 8;
const MAX_OUTPUT_HEIGHT = 1500;
const CUTOUT_CACHE = join(ROOT, ".cache", "cutouts");
const CUTOUT_WORKER = join(ROOT, "scripts", "lib", "cutout-worker.mts");
const run = promisify(execFile);

/**
 * The photo with its background removed. Background removal runs in its own process
 * (its ONNX runtime clashes with the segmenter's) and is cached on disk.
 */
async function cutoutFor(source: string): Promise<Raster> {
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

/** Where the segmenter sees the product's kind of clothing, and how much of the cut-out looks like a person. */
async function segment(segmenter: ImageSegmentationPipeline, cutout: Raster, category: Category) {
  const flat = await rasterImage(cutout).flatten({ background: "#ffffff" }).png().toBuffer();
  const image = await RawImage.fromBlob(new Blob([new Uint8Array(flat)], { type: "image/png" }));
  const results = await segmenter(image);
  const size = cutout.width * cutout.height;
  const target = new Uint8Array(size);
  const standIn = new Uint8Array(size);
  let personPixels = 0;
  for (const { label, mask } of results) {
    const isPerson = PERSON_LABELS.has(label ?? "");
    const into = CATEGORY_LABELS[category].includes(label as Label)
      ? target
      : STAND_IN_LABELS[category].includes(label as Label)
        ? standIn
        : null;
    for (let i = 0; i < size; i++) {
      if (mask.data[i * mask.channels] <= 127) continue;
      if (into) into[i] = 1;
      if (isPerson && cutout.data[i * 4 + 3] > 32) personPixels++;
    }
  }
  let opaque = 0;
  for (let i = 0; i < size; i++) if (cutout.data[i * 4 + 3] > 32) opaque++;
  const area = (mask: Uint8Array) => mask.reduce((sum, value) => sum + value, 0);
  const clothing = area(standIn) > area(target) ? Uint8Array.from(target, (value, i) => value | standIn[i]) : target;
  return { clothing, personShare: personPixels / Math.max(1, opaque) };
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

/** Pixels not reachable from the image border without crossing the mask: holes fully inside it. */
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

/**
 * The garment (plus its hanger, if the photo has one): the cut-out minus stray specks,
 * edges shaved by a pixel. See-through parts (mesh, gaps between straps and hanger) stay see-through.
 */
function garmentMask({ data, width, height }: Raster): Uint8Array {
  const opaque = Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] >= 32 ? 1 : 0));
  return morph(mainComponents(opaque, width, height), width, height, 1, false);
}

/**
 * A garment hung on a wall casts a soft shadow that background removal keeps as a
 * see-through grey blob beside it. Drop dim, see-through areas outside the clothing that are
 * thick enough to be a shadow, with their thin tails; a pale hanger and its edges stay.
 */
function dropCastShadow(mask: Uint8Array, cutout: Raster, clothing: Uint8Array): Uint8Array {
  const { data, width, height } = cutout;
  const region = clothingRegion(clothing, width, height);
  const isDim = (i: number) => 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2] < SHADOW_MAX_LUMINANCE;
  const soft = Uint8Array.from(mask, (value, i) => (value && data[i * 4 + 3] < SHADOW_ALPHA && !region[i] && isDim(i) ? 1 : 0));
  const radius = Math.max(2, Math.round(height * SHADOW_THICKNESS));
  const thick = morph(morph(soft, width, height, radius, false), width, height, radius, true);
  const shadow = growWithin(thick, soft, width, height);
  const kept = Uint8Array.from(mask, (value, i) => (value && !shadow[i] ? 1 : 0));
  return mainComponents(kept, width, height);
}

/** Every pixel of `within` 8-connected to a seed: a shadow's thin tails go with its body. */
function growWithin(seeds: Uint8Array, within: Uint8Array, width: number, height: number): Uint8Array {
  const grown = Uint8Array.from(seeds, (value, i) => (value && within[i] ? 1 : 0));
  const queue = new Int32Array(grown.length);
  let tail = 0;
  for (let i = 0; i < grown.length; i++) if (grown[i]) queue[tail++] = i;
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const x = i % width;
    const y = (i - x) / width;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
        const j = yy * width + xx;
        if (within[j] && !grown[j]) {
          grown[j] = 1;
          queue[tail++] = j;
        }
      }
    }
  }
  return grown;
}

/**
 * The pixels to recolor: only what the segmenter calls clothing when the photo also shows
 * a hanger or props (always, when the product says the photo has its own hanger), else everything.
 */
function tintRegionFor(
  mask: Uint8Array,
  clothing: Uint8Array,
  { hasOwnHanger, width, height }: { hasOwnHanger: boolean; width: number; height: number },
): Uint8Array {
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
  if (maxX < 0) throw new Error("Nothing was left after removing the background");
  const left = Math.max(0, minX - PADDING_PX);
  const top = Math.max(0, minY - PADDING_PX);
  return { left, top, width: Math.min(width, maxX + PADDING_PX + 1) - left, height: Math.min(height, maxY + PADDING_PX + 1) - top };
}

/**
 * Hook point and hanger span from the garment's outline. y is where the garment hangs from:
 * the shoulders of a top, the bar of a hanger in the photo, or the waistband of bottoms on a
 * drawn clip hanger. When the photo shows its own hanger, x is the hook's tip (the top of the
 * cut-out), so the garment swings from it.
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
  const minShare = isTop || hasOwnHanger ? SHOULDER_SHARE : WAISTBAND_SHARE;
  let hangRow = topRow;
  while (hangRow < height && row(hangRow)[2] < widest * minShare) hangRow++;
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

async function writeTintMask(file: string, region: Uint8Array, cutout: Raster, box: ReturnType<typeof bounds>) {
  const alpha = new Uint8ClampedArray(cutout.width * cutout.height * 4);
  for (let i = 0; i < region.length; i++) {
    alpha.fill(255, i * 4, i * 4 + 3);
    alpha[i * 4 + 3] = region[i] ? 255 : 0;
  }
  await rasterImage({ data: alpha, width: cutout.width, height: cutout.height })
    .extract(box)
    .resize({ height: MAX_OUTPUT_HEIGHT, withoutEnlargement: true })
    .webp({ quality: 80, alphaQuality: 90 })
    .toFile(file);
}

async function extract(
  segmenter: ImageSegmentationPipeline,
  product: Product,
  view: GarmentView,
  source: string,
  debugDir?: string,
): Promise<GarmentImage> {
  const cutout = await cutoutFor(source);
  const { clothing, personShare } = await segment(segmenter, cutout, product.category);
  const mask = dropCastShadow(garmentMask(cutout), cutout, clothing);
  const hasOwnHanger = product.hanger === false;
  const isTinted = product.recolor !== false;
  const tintRegion = isTinted ? tintRegionFor(mask, clothing, { hasOwnHanger, width: cutout.width, height: cutout.height }) : null;

  const rgba = Uint8ClampedArray.from(cutout.data);
  if (tintRegion) neutralize(rgba, tintRegion);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) rgba[i * 4 + 3] = 0;
  }

  const box = bounds(mask, cutout.width, cutout.height);
  const cropped = new Uint8Array(box.width * box.height);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) cropped[y * box.width + x] = mask[(y + box.top) * cutout.width + x + box.left];
  }
  const hang = measureHang(cropped, box.width, box.height, product.category !== "bottoms", hasOwnHanger);

  const output = await rasterImage({ data: rgba, width: cutout.width, height: cutout.height })
    .extract(box)
    .resize({ height: MAX_OUTPUT_HEIGHT, withoutEnlargement: true })
    .webp({ quality: 90, alphaQuality: 95, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  const name = `${product.slug}-${view}`;
  await writeFile(join(OUTPUT_DIR, `${name}.webp`), output.data);
  let tintMask: string | undefined;
  if (tintRegion && tintRegion !== mask) {
    await writeTintMask(join(OUTPUT_DIR, `${name}-tint.webp`), tintRegion, cutout, box);
    tintMask = `/garments/${name}-tint.webp`;
  }
  if (!hasOwnHanger && personShare >= WORN_WARNING_SHARE) {
    process.stdout.write(
      `  warning: ${name} looks like it is being worn; photograph garments on their own, on a hanger or laid flat\n`,
    );
  }
  if (tintMask) process.stdout.write(`  ${name}: recoloring the garment only, not its hanger\n`);

  if (debugDir) {
    await mkdir(debugDir, { recursive: true });
    await writeMask(join(debugDir, `${name}-mask.png`), mask, cutout.width, cutout.height);
    await writeMask(join(debugDir, `${name}-clothing.png`), clothing, cutout.width, cutout.height);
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

/** Every product, from products/<slug>/product.json. */
async function loadProducts(): Promise<Product[]> {
  let folders: string[];
  try {
    // Folders starting with "_" (like _template) are examples, not products.
    folders = (await readdir(PRODUCTS_DIR, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_") && !entry.name.startsWith("."))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const products: Product[] = [];
  for (const folder of folders.sort()) {
    const specFile = join(PRODUCTS_DIR, folder, "product.json");
    let raw: unknown;
    try {
      raw = JSON.parse(await readFile(specFile, "utf8"));
    } catch (error: unknown) {
      throw new Error(`products/${folder}/product.json could not be read: ${error instanceof Error ? error.message : String(error)}`);
    }
    products.push(parseProductSpec(raw, folder));
  }
  return products;
}

async function writeProducts(products: readonly Product[]): Promise<void> {
  const header = `// Generated by \`npm run garments\` from the products/ folder. Do not edit by hand:
// add or change a garment in products/<slug>/product.json and run the command again.
import type { Product } from "./catalog.ts";
`;
  await writeFile(GENERATED, `${header}\nexport const ADDED_PRODUCTS: readonly Product[] = ${JSON.stringify(products, null, 2)};\n`);
}

async function extractViews(segmenter: ImageSegmentationPipeline, product: Product, debugDir?: string): Promise<GarmentViews> {
  const views: Partial<GarmentViews> = {};
  for (const view of ["front", "back"] as const) {
    const source = product.photos[view]?.source;
    if (!source) continue;
    const started = performance.now();
    views[view] = await extract(segmenter, product, view, source, debugDir);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    process.stdout.write(`${product.slug} ${view}: ${views[view]?.width}x${views[view]?.height} in ${seconds}s\n`);
  }
  if (!views.front) throw new Error("it has no front photo");
  return { front: views.front, ...(views.back ? { back: views.back } : {}) };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const value = (name: string) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const only = value("only")?.split(",").filter(Boolean);
  const debugDir = value("debug");
  const allProducts = await loadProducts();
  await writeProducts(allProducts);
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

main().catch((error: unknown) => {
  process.stderr.write(`Garment extraction failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
});
