/**
 * Photo loading shared by the asset scripts. Downloads are cached in .cache/photos.
 * Background removal lives in cutout.mts so scripts that use another ONNX runtime
 * (the garment segmenter) never load it in the same process.
 */
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp, { type Sharp } from "sharp";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export interface Raster {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

type Site = "unsplash" | "pexels";

const CACHE_DIR = join(ROOT, ".cache", "photos");
const DOWNLOAD_WIDTH = 1800;
const PHOTO_IDS: Readonly<Record<Site, RegExp>> = {
  unsplash: /^[A-Za-z0-9_-]{6,20}$/,
  pexels: /^\d{4,12}$/,
};

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function downloadUrl(site: Site, id: string): string {
  return site === "unsplash"
    ? `https://unsplash.com/photos/${id}/download?force=true&w=${DOWNLOAD_WIDTH}`
    : `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${DOWNLOAD_WIDTH}`;
}

async function download(site: Site, id: string): Promise<Buffer> {
  if (!PHOTO_IDS[site].test(id)) throw new Error(`"${id}" is not a valid ${site} photo id`);
  const cached = join(CACHE_DIR, site === "unsplash" ? `${id}.jpg` : `pexels-${id}.jpg`);
  if (await exists(cached)) return readFile(cached);

  const response = await fetch(downloadUrl(site, id));
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !type.startsWith("image/")) {
    throw new Error(`Downloading ${site} photo ${id} failed: HTTP ${response.status} (${type || "no type"})`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(cached, bytes);
  return bytes;
}

/** Loads "unsplash:<id>", "pexels:<id>" or a photo path relative to the project. */
export async function loadPhoto(source: string): Promise<Buffer> {
  const [prefix, id] = source.split(":");
  if ((prefix === "unsplash" || prefix === "pexels") && id) return download(prefix, id);
  const file = resolve(ROOT, source);
  if (!file.startsWith(ROOT + sep)) throw new Error(`Photo "${source}" must be inside the project folder`);
  return readFile(file);
}

export function rasterImage(raster: Raster): Sharp {
  const bytes = Buffer.from(raster.data.buffer, raster.data.byteOffset, raster.data.byteLength);
  return sharp(bytes, { raw: { width: raster.width, height: raster.height, channels: 4 } });
}

export async function readRaster(file: string): Promise<Raster> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
}
