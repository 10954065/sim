import Link from "next/link";
import { ModelLineup } from "@/components/lineup/model-lineup";
import { Clothesline } from "@/components/product/clothesline";
import { ArrowRightIcon } from "@/components/ui/icons";
import { LOOKS, PRODUCTS } from "@/data/catalog";

const STEPS = [
  { title: "Browse the lineup", body: "Drag, scroll sideways or use the arrows to bring a model to the front." },
  { title: "Step into a look", body: "Click the model at the front to see every piece they wear and its price." },
  { title: "Take what you like", body: "Add the whole look, or just the pieces you want, in your size." },
] as const;

export default function HomePage() {
  return (
    <>
      <ModelLineup />

      <section aria-labelledby="pieces-title" className="py-24 md:py-32">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-5 md:grid-cols-[1fr_auto] md:items-end md:px-10">
          <h2 id="pieces-title" className="font-display text-[clamp(3rem,7vw,6.5rem)] leading-[0.9]">
            The pieces,
            <br />
            <em className="text-ink-soft">one at a time.</em>
          </h2>
          <Link
            href="/shop"
            className="group inline-flex items-center gap-3 self-start rounded-full border border-ink px-6 py-3 text-sm font-medium transition-colors hover:bg-ink hover:text-paper md:self-end"
          >
            Shop all {PRODUCTS.length} pieces
            <ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
        <div className="mt-10">
          <Clothesline products={PRODUCTS} label="The pieces" />
        </div>
      </section>

      <section aria-labelledby="how-title" className="border-t border-line">
        <div className="mx-auto grid max-w-[1600px] gap-14 px-5 py-24 md:grid-cols-12 md:px-10 md:py-32">
          <h2 id="how-title" className="font-display text-[clamp(2.4rem,4.6vw,4.4rem)] leading-[1.02] md:col-span-7">
            {LOOKS.length} people, {PRODUCTS.length} pieces, one lineup. Pick a model, step into the look and take
            home the parts you like.
          </h2>
          <ol className="space-y-8 self-end md:col-span-4 md:col-start-9">
            {STEPS.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-x-4">
                <span className="font-display text-2xl text-ink-faint tabular-nums">0{index + 1}</span>
                <div>
                  <h3 className="font-medium">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
