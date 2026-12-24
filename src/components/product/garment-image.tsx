import Image from "next/image";
import type { CSSProperties } from "react";
import type { GarmentView } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { getGarmentImage } from "@/lib/catalog";

type Props = {
  productSlug: string;
  /** Colorway color; the neutral garment is multiplied by it. */
  hex: string;
  alt: string;
  sizes: string;
  className?: string;
  style?: CSSProperties;
  isEager?: boolean;
  view?: GarmentView;
};

/**
 * A garment on its own, recolored live: a neutral grey cut-out multiplied by
 * the colorway color. Changing the color fades smoothly between colorways.
 */
export function GarmentImage({ productSlug, hex, alt, sizes, className, style, isEager = false, view = "front" }: Props) {
  const image = getGarmentImage(productSlug, view);
  const isTinted = image.tint !== false;
  const mask = `url(${image.tintMask ?? image.src})`;

  return (
    <div
      className={cx("relative isolate", className)}
      style={{ aspectRatio: `${image.width} / ${image.height}`, ...style }}
    >
      <Image
        src={image.src}
        width={image.width}
        height={image.height}
        alt={alt}
        sizes={sizes}
        loading={isEager ? "eager" : "lazy"}
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full select-none"
      />
      {isTinted && (
      <span
        aria-hidden="true"
        data-testid="garment-tint"
        className="pointer-events-none absolute inset-0 mix-blend-multiply transition-[background-color] duration-700 ease-out-expo"
        style={{
          backgroundColor: hex,
          maskImage: mask,
          WebkitMaskImage: mask,
          maskSize: "100% 100%",
          WebkitMaskSize: "100% 100%",
        }}
      />
      )}
    </div>
  );
}
