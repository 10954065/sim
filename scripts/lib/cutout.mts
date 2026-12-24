/** Local background removal: returns the person in a photo as full-resolution RGBA. */
import { removeBackground } from "@imgly/background-removal-node";
import sharp from "sharp";
import type { Raster } from "./photos.mts";

export async function cutOutPerson(photo: Buffer): Promise<Raster> {
  // rotate() applies the camera's EXIF orientation before anything else.
  const png = await sharp(photo).rotate().png().toBuffer();
  const result = await removeBackground(new Blob([new Uint8Array(png)], { type: "image/png" }), {
    model: "medium",
    output: { format: "image/png" },
  });
  const { data, info } = await sharp(Buffer.from(await result.arrayBuffer()))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
}
