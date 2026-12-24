/**
 * Cuts the person out of one photo and saves it as a PNG:
 *   node scripts/lib/cutout-worker.mts <source> <output.png>
 * Run as its own process by extract-garments.mts.
 */
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { cutOutPerson } from "./cutout.mts";
import { loadPhoto, rasterImage } from "./photos.mts";

const [source, output] = process.argv.slice(2);
if (!source || !output) {
  process.stderr.write("Usage: cutout-worker.mts <source> <output.png>\n");
  process.exit(2);
}

try {
  const person = await cutOutPerson(await loadPhoto(source));
  await mkdir(dirname(output), { recursive: true });
  await rasterImage(person).png().toFile(output);
} catch (error: unknown) {
  process.stderr.write(`Cutout of ${source} failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
