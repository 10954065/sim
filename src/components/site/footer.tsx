import Link from "next/link";
import { BRAND } from "@/config/brand";
import { LOOKS, PRODUCTS, type PhotoCredit } from "@/data/catalog";

const uniqueBy = (credits: readonly PhotoCredit[]): PhotoCredit[] => [
  ...new Map(credits.map((credit) => [credit.photographer, credit])).values(),
];

const photographers = uniqueBy(LOOKS.map((look) => look.photo.credit));
const productPhotographers = uniqueBy(
  PRODUCTS.flatMap((product) => [product.photos.front.credit, product.photos.back?.credit]).filter(
    (credit): credit is PhotoCredit => credit !== undefined,
  ),
);

export function Footer() {
  return (
    <footer className="border-t border-line bg-paper-deep/50">
      <div className="mx-auto grid max-w-[1600px] gap-12 px-5 py-16 md:grid-cols-[1.5fr_1fr_1.2fr] md:px-10">
        <div>
          <p className="font-display text-6xl leading-none">Standstill.</p>
          <p className="mt-4 max-w-sm text-sm text-ink-soft">
            {BRAND.tagline} {BRAND.collection}, {BRAND.season}.
          </p>
        </div>
        <nav aria-label="Footer" className="text-sm">
          <h2 className="text-xs uppercase tracking-[0.22em] text-ink-soft">Shop</h2>
          <ul className="mt-4 space-y-2">
            <li>
              <Link href="/#lineup" className="hover:underline">
                The lineup
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:underline">
                Every piece
              </Link>
            </li>
          </ul>
        </nav>
        <div className="text-sm">
          <h2 className="text-xs uppercase tracking-[0.22em] text-ink-soft">Photography</h2>
          <p className="mt-4 text-ink-soft">
            Model photos from{" "}
            <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer" className="underline">
              Unsplash
            </a>{" "}
            by{" "}
            {photographers.map((credit, index) => (
              <span key={credit.photographer}>
                <a href={credit.profileUrl ?? credit.photoUrl} target="_blank" rel="noopener noreferrer" className="text-ink hover:underline">
                  {credit.photographer}
                </a>
                {index < photographers.length - 2 ? ", " : index === photographers.length - 2 ? " and " : "."}
              </span>
            ))}
          </p>
          {productPhotographers.length > 0 && (
            <p className="mt-3 text-ink-soft">
              Product photos from{" "}
              <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer" className="underline">
                Pexels
              </a>{" "}
              by{" "}
              {productPhotographers.map((credit, index) => (
                <span key={credit.photographer}>
                  <a href={credit.profileUrl ?? credit.photoUrl} target="_blank" rel="noopener noreferrer" className="text-ink hover:underline">
                    {credit.photographer}
                  </a>
                  {index < productPhotographers.length - 1 ? " and " : "."}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
      <p className="mx-auto max-w-[1600px] px-5 pb-8 text-xs text-ink-faint md:px-10">
        This is a preview store. Checkout isn&apos;t live yet and no orders are taken.
      </p>
    </footer>
  );
}
