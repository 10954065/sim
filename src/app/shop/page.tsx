import type { Metadata } from "next";
import { ShopGrid } from "@/components/product/shop-grid";
import { BRAND } from "@/config/brand";
import { PRODUCTS } from "@/data/catalog";

export const metadata: Metadata = {
  title: "Shop",
  description: `Every piece from ${BRAND.collection}, each shown on the model wearing it.`,
};

export default function ShopPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-5 pt-28 pb-24 md:px-10 md:pt-36">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
        <div>
          <p className="text-xs tracking-[0.22em] text-ink-soft uppercase">
            {BRAND.collection} · {BRAND.season}
          </p>
          <h1 className="mt-3 font-display text-[clamp(3.5rem,9vw,8rem)] leading-[0.9]">Every piece</h1>
        </div>
        <p className="max-w-xs text-sm leading-relaxed text-ink-soft">
          Each piece is shown on the model wearing it. Open one to tilt it, swing it and switch colors.
        </p>
      </header>
      <ShopGrid products={PRODUCTS} />
    </div>
  );
}
