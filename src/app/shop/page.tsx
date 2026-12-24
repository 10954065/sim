import type { Metadata } from "next";
import { Clothesline } from "@/components/product/clothesline";
import { BRAND } from "@/config/brand";
import { PRODUCTS, type Category } from "@/data/catalog";

export const metadata: Metadata = {
  title: "Shop",
  description: `Every piece from ${BRAND.collection}, hanging on the rail.`,
};

const RAILS: readonly { category: Category; title: string }[] = [
  { category: "tops", title: "Tops" },
  { category: "bottoms", title: "Bottoms" },
];

export default function ShopPage() {
  return (
    <div className="pt-28 pb-24 md:pt-36">
      <header className="mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-6 border-b border-line px-5 pb-8 md:px-10">
        <div>
          <p className="text-xs tracking-[0.22em] text-ink-soft uppercase">
            {BRAND.collection} · {BRAND.season}
          </p>
          <h1 className="mt-3 font-display text-[clamp(3.5rem,9vw,8rem)] leading-[0.9]">Every piece</h1>
        </div>
        <p className="max-w-xs text-sm leading-relaxed text-ink-soft">
          Everything hangs on the rail. Drag it sideways, then pick a piece to see it up close and change its color.
        </p>
      </header>

      {RAILS.map(({ category, title }) => {
        const products = PRODUCTS.filter((product) => product.category === category);
        return (
          <section key={category} aria-labelledby={`rail-${category}`} className="mt-14">
            <h2
              id={`rail-${category}`}
              className="mx-auto flex max-w-[1600px] items-baseline gap-3 px-5 font-display text-4xl md:px-10 md:text-5xl"
            >
              {title}
              <span className="font-sans text-sm text-ink-soft tabular-nums">{products.length} pieces</span>
            </h2>
            <div className="mt-4">
              <Clothesline products={products} label={title} />
            </div>
          </section>
        );
      })}
    </div>
  );
}
