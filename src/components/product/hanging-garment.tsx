import { useId, type CSSProperties } from "react";
import type { GarmentView, Product } from "@/data/catalog";
import { cx } from "@/lib/cx";
import { formatPrice, getGarmentImage } from "@/lib/catalog";
import { HANGERS, hangLayout, type HangLayout, type HangerKind } from "@/lib/hanging";
import { GarmentImage } from "./garment-image";

type Props = {
  product: Product;
  hex: string;
  /** Describe the garment for screen readers; leave empty when a link already names it. */
  alt?: string;
  sizes: string;
  isEager?: boolean;
  hasTag?: boolean;
  /** Back views float on their own: from behind, a hood hides the hanger's hook. */
  hasHanger?: boolean;
  view?: GarmentView;
  className?: string;
  style?: CSSProperties;
};

const pct = (fraction: number): string => `${(fraction * 100).toFixed(3)}%`;

export function hangerKindFor(product: Product): HangerKind {
  if (product.hanger === false) return "own";
  return product.category === "bottoms" ? "clip" : "shoulder";
}

/** Layout for a product's garment on its hanger (fractions of the hanging box). */
export function productHangLayout(product: Product, view: GarmentView = "front"): HangLayout {
  return hangLayout(getGarmentImage(product.slug, view), hangerKindFor(product));
}

function HookPath() {
  return (
    <path
      d="M60 25 V18 C60 13 67 12 67 7 C67 3.5 63.8 1.5 60.5 1.5 C57 1.5 54.5 4 54.5 7"
      fill="none"
      stroke="#8a8782"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  );
}

function WoodGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stopColor="#d6b285" />
      <stop offset="1" stopColor="#a87d4f" />
    </linearGradient>
  );
}

/** A wooden shoulder hanger: it sits behind the garment, so only the hook and neck show. */
function ShoulderHanger({ gradientId }: { gradientId: string }) {
  const { viewWidth, viewHeight } = HANGERS.shoulder;
  return (
    <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} className="block h-auto w-full" aria-hidden="true">
      <defs>
        <WoodGradient id={gradientId} />
      </defs>
      <HookPath />
      <rect x="57.5" y="23" width="5" height="7" rx="1.5" fill="#9b7246" />
      <path
        d="M3 51 Q60 21 117 51 Q118.5 53.5 116 54.5 Q60 28 4 54.5 Q1.5 53.5 3 51 Z"
        fill={`url(#${gradientId})`}
      />
    </svg>
  );
}

/** A clip hanger for trousers and shorts: a wooden bar with two black clips. */
function ClipHanger({ gradientId }: { gradientId: string }) {
  const { viewWidth, viewHeight } = HANGERS.clip;
  return (
    <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} className="block h-auto w-full" aria-hidden="true">
      <defs>
        <WoodGradient id={gradientId} />
      </defs>
      <HookPath />
      <rect x="4" y="24" width="112" height="6" rx="3" fill={`url(#${gradientId})`} />
      {[18, 102].map((cx) => (
        <g key={cx}>
          <rect x={cx - 6} y="28" width="12" height="18" rx="2" fill="#2a2927" />
          <rect x={cx - 4} y="30" width="2" height="12" rx="1" fill="#55524d" />
        </g>
      ))}
    </svg>
  );
}

/**
 * A garment hanging on a hanger, recolored to the colorway. Its root box is
 * sized by width; the hook sits at the very top so it can hang from a line.
 */
export function HangingGarment({
  product,
  hex,
  alt = "",
  sizes,
  isEager = false,
  hasTag = false,
  hasHanger = true,
  view = "front",
  className,
  style,
}: Props) {
  const gradientId = useId();
  const kind = hangerKindFor(product);
  const layout = productHangLayout(product, view);
  const isHangerShown = hasHanger && kind !== "own";
  const hanger = (
    <div
      className="pointer-events-none absolute"
      style={{ left: pct(layout.hanger.left), top: pct(layout.hanger.top), width: pct(layout.hanger.width) }}
    >
      {kind === "clip" ? <ClipHanger gradientId={gradientId} /> : <ShoulderHanger gradientId={gradientId} />}
    </div>
  );

  return (
    <div className={cx("relative", className)} style={{ aspectRatio: String(layout.aspect), ...style }}>
      {isHangerShown && kind === "shoulder" && hanger}
      <GarmentImage
        productSlug={product.slug}
        hex={hex}
        alt={alt}
        sizes={sizes}
        isEager={isEager}
        view={view}
        className="absolute inset-x-0"
        style={{ top: pct(layout.garment.top), height: pct(layout.garment.height) }}
      />
      {isHangerShown && kind === "clip" && hanger}
      {hasTag && (
        <div
          aria-hidden="true"
          className="absolute flex origin-top -rotate-6 flex-col items-center [scale:var(--line-scale,1)]"
          style={{ left: pct(layout.tag.left), top: pct(layout.tag.top) }}
        >
          <span className="h-5 w-px bg-ink/40" />
          <span className="relative rounded-[3px] bg-[#e7dbc3] px-2 pt-2.5 pb-1.5 text-center shadow-[0_6px_14px_-8px_rgba(22,21,19,0.5)]">
            <span className="absolute top-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-paper" />
            <span className="block max-w-[5.5rem] truncate text-[10px] leading-tight font-medium">{product.name}</span>
            <span className="block text-[10px] leading-tight text-ink-soft tabular-nums">{formatPrice(product.priceCents)}</span>
          </span>
        </div>
      )}
    </div>
  );
}
