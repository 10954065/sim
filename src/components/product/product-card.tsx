import Link from "next/link";
import type { Product } from "@/data/catalog";
import { formatPrice } from "@/lib/catalog";
import { GarmentShot } from "./garment-shot";

type Props = {
  product: Product;
  sizes?: string;
};

const CATEGORY_LABEL = { tops: "Top", bottoms: "Bottom" } as const;

export function ProductCard({ product, sizes = "(max-width: 768px) 50vw, 25vw" }: Props) {
  const [lead] = product.colorways;
  const colorCount = product.colorways.length;

  return (
    <Link href={`/product/${product.slug}`} className="group block outline-none [perspective:1000px]">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] bg-paper-deep transition-transform duration-700 ease-out-expo group-hover:[transform:rotateX(6deg)_translateY(-6px)] group-focus-visible:ring-2 group-focus-visible:ring-ink group-focus-visible:ring-offset-4 group-focus-visible:ring-offset-paper">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#fbf8f3_0%,transparent_72%)]" />
        <GarmentShot
          shot={lead.shot}
          alt={`${product.name} in ${lead.name}, worn by a model`}
          sizes={sizes}
          className="absolute inset-0 transition-transform duration-700 ease-out-expo group-hover:scale-[1.05]"
        />
        <span className="absolute top-4 left-4 rounded-full bg-paper/80 px-3 py-1 text-[11px] tracking-[0.18em] text-ink-soft uppercase backdrop-blur">
          {CATEGORY_LABEL[product.category]}
        </span>
      </div>
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-medium">{product.name}</h3>
          <div className="mt-2 flex items-center gap-2">
            <ul aria-label={`${colorCount} ${colorCount === 1 ? "color" : "colors"}`} className="flex gap-1.5">
              {product.colorways.map((colorway) => (
                <li
                  key={colorway.id}
                  title={colorway.name}
                  className="size-3 rounded-full ring-1 ring-ink/15"
                  style={{ backgroundColor: colorway.hex }}
                />
              ))}
            </ul>
            {colorCount > 1 && <span className="text-xs text-ink-soft">{colorCount} colors</span>}
          </div>
        </div>
        <p className="shrink-0 tabular-nums">{formatPrice(product.priceCents)}</p>
      </div>
    </Link>
  );
}
