/**
 * Cuts each model out of their photo and writes a transparent WebP for the lineup.
 *
 *   npm run cutout                     every look
 *   npm run cutout -- --only=look-03   one look
 *
 * Photos come from each look's photo.source in src/data/catalog.ts: "unsplash:<id>",
 * "pexels:<id>" or a path to a local photo. To use your own photoshoot, point source
 * at your file and run this again. Background removal runs locally.
 */
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { LOOKS } from "../src/data/catalog.ts";
import { cutOutPerson } from "./lib/cutout.mts";
import { ROOT, loadPhoto, rasterImage, type Raster } from "./lib/photos.mts";

interface ModelImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

const OUTPUT_DIR = join(ROOT, "public", "models");
const MANIFEST = join(ROOT, "src", "data", "model-images.json");
const TARGET_HEIGHT = 1600;
const ALPHA_THRESHOLD = 24;
const PADDING_PX = 6;

/** Bounding box of the pixels that are clearly part of the person. */
function opaqueBounds({ data, width, height }: Raster) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < ALPHA_THRESHOLD) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) throw new Error("No person was found in the photo");
  const left = Math.max(0, minX - PADDING_PX);
  const top = Math.max(0, minY - PADDING_PX);
  return {
    left,
    top,
    width: Math.min(width, maxX + PADDING_PX + 1) - left,
    height: Math.min(height, maxY + PADDING_PX + 1) - top,
  };
}

async function readManifest(): Promise<Record<string, ModelImage>> {
  try {
    await access(MANIFEST);
  } catch {
    return {};
  }
  return JSON.parse(await readFile(MANIFEST, "utf8")) as Record<string, ModelImage>;
}

async function main(): Promise<void> {
  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
  const looks = LOOKS.filter((look) => !only || look.id === only);
  if (looks.length === 0) throw new Error(`No look has the id "${only}"`);

  await mkdir(OUTPUT_DIR, { recursive: true });
  let manifest = await readManifest();

  for (const look of looks) {
    const started = performance.now();
    const person = await cutOutPerson(await loadPhoto(look.photo.source));
    const output = await rasterImage(person)
      .extract(opaqueBounds(person))
      .resize({ height: TARGET_HEIGHT, withoutEnlargement: true })
      .webp({ quality: 86, alphaQuality: 92, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    await writeFile(join(OUTPUT_DIR, `${look.id}.webp`), output.data);
    manifest = {
      ...manifest,
      [look.id]: { src: `/models/${look.id}.webp`, width: output.info.width, height: output.info.height },
    };
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    process.stdout.write(`${look.id}: ${output.info.width}x${output.info.height} in ${seconds}s\n`);
  }

  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`Cutout failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
});
