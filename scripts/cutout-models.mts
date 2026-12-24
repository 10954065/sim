/**
 * Cuts each model out of their photo and writes a transparent WebP for the lineup.
 *
 *   npm run cutout                     every look
 *   npm run cutout -- --only=look-03   one look
 *
 * Photos come from each look's photo.source in src/data/catalog.ts: either
 * "unsplash:<photo id>" (downloaded once into .cache/photos) or a path to a local
 * photo. To use your own photoshoot, point source at your file and run this again.
 * Background removal runs locally; no photo is uploaded anywhere.
 */
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { removeBackground } from "@imgly/background-removal-node";
import sharp from "sharp";
import { LOOKS, type Look } from "../src/data/catalog.ts";

interface ModelImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE_DIR = join(ROOT, ".cache", "photos");
const OUTPUT_DIR = join(ROOT, "public", "models");
const MANIFEST = join(ROOT, "src", "data", "model-images.json");
const DOWNLOAD_WIDTH = 1800;
const TARGET_HEIGHT = 1600;
const ALPHA_THRESHOLD = 24;
const PADDING_PX = 6;
const UNSPLASH_ID = /^[A-Za-z0-9_-]{6,20}$/;

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function downloadFromUnsplash(id: string): Promise<Buffer> {
  if (!UNSPLASH_ID.test(id)) throw new Error(`"${id}" is not an Unsplash photo id`);
  const cached = join(CACHE_DIR, `${id}.jpg`);
  if (await exists(cached)) return readFile(cached);

  const response = await fetch(`https://unsplash.com/photos/${id}/download?force=true&w=${DOWNLOAD_WIDTH}`);
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !type.startsWith("image/")) {
    throw new Error(`Downloading Unsplash photo ${id} failed: HTTP ${response.status} (${type || "no type"})`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(cached, bytes);
  return bytes;
}

async function readLocalPhoto(path: string): Promise<Buffer> {
  const file = resolve(ROOT, path);
  if (!file.startsWith(ROOT + sep)) throw new Error(`Photo "${path}" must be inside the project folder`);
  return readFile(file);
}

function loadPhoto(look: Look): Promise<Buffer> {
  const { source } = look.photo;
  return source.startsWith("unsplash:")
    ? downloadFromUnsplash(source.slice("unsplash:".length))
    : readLocalPhoto(source);
}

/** Bounding box of the pixels that are clearly part of the person. */
function opaqueBounds(rgba: Buffer, width: number, height: number): Box {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] < ALPHA_THRESHOLD) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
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

async function cutOut(photo: Buffer, outputFile: string): Promise<{ width: number; height: number }> {
  // rotate() applies the camera's EXIF orientation before anything else.
  const png = await sharp(photo).rotate().png().toBuffer();
  const result = await removeBackground(new Blob([new Uint8Array(png)], { type: "image/png" }), {
    model: "medium",
    output: { format: "image/png" },
  });
  const foreground = Buffer.from(await result.arrayBuffer());

  const { data, info } = await sharp(foreground).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = opaqueBounds(data, info.width, info.height);

  const output = await sharp(foreground)
    .extract(box)
    .resize({ height: TARGET_HEIGHT, withoutEnlargement: true })
    .webp({ quality: 86, alphaQuality: 92, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  await writeFile(outputFile, output.data);
  return { width: output.info.width, height: output.info.height };
}

async function readManifest(): Promise<Record<string, ModelImage>> {
  if (!(await exists(MANIFEST))) return {};
  return JSON.parse(await readFile(MANIFEST, "utf8")) as Record<string, ModelImage>;
}

async function main(): Promise<void> {
  const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
  const looks = LOOKS.filter((look) => !only || look.id === only);
  if (looks.length === 0) throw new Error(`No look has the id "${only}"`);

  await mkdir(OUTPUT_DIR, { recursive: true });
  const manifest = { ...(await readManifest()) };

  for (const look of looks) {
    const started = performance.now();
    const photo = await loadPhoto(look);
    const size = await cutOut(photo, join(OUTPUT_DIR, `${look.id}.webp`));
    manifest[look.id] = { src: `/models/${look.id}.webp`, ...size };
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    process.stdout.write(`${look.id}: ${size.width}x${size.height} in ${seconds}s\n`);
  }

  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`Cutout failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
});
