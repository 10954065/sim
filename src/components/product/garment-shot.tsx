import Image from "next/image";
import type { ProductShot } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { getModelImage } from "@/lib/catalog";

type Props = {
  shot: ProductShot;
  alt: string;
  /** Responsive `sizes` for the visible box. */
  sizes: string;
  /** Sizing and positioning for the box; it must be `relative` or `absolute`. */
  className?: string;
  isEager?: boolean;
  /** Fade the cut edges of the crop into the background. */
  hasFade?: boolean;
};

function fadeMask(top: number, bottom: number): string | undefined {
  const start = top > 0 ? "transparent 0%, black 10%" : "black 0%";
  const end = bottom < 1 ? "black 86%, transparent 100%" : "black 100%";
  return top > 0 || bottom < 1 ? `linear-gradient(to bottom, ${start}, ${end})` : undefined;
}

/**
 * Shows one garment by framing the slice of its model's cut-out photo that
 * contains it, so products are always shown on the person wearing them.
 */
export function GarmentShot({ shot, alt, sizes, className, isEager = false, hasFade = true }: Props) {
  const image = getModelImage(shot.lookId);
  const span = shot.bottom - shot.top;
  const mask = hasFade ? fadeMask(shot.top, shot.bottom) : undefined;

  return (
    <div className={cx("overflow-hidden", className)} style={{ maskImage: mask, WebkitMaskImage: mask }}>
      <Image
        src={image.src}
        width={image.width}
        height={image.height}
        alt={alt}
        sizes={sizes}
        loading={isEager ? "eager" : "lazy"}
        draggable={false}
        className="pointer-events-none absolute left-1/2 max-w-none -translate-x-1/2 select-none"
        style={{ height: `${100 / span}%`, width: "auto", top: `${(-shot.top / span) * 100}%` }}
      />
    </div>
  );
}
