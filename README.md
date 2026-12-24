# STANDSTILL

A clothing storefront built around a lineup of real models. The home page stands every look in a row with depth: the model at the front is sharp and full size, the others step back, shrink, blur and turn toward the centre. Drag, scroll sideways or use the arrows to bring someone forward, then click them to shop the look.

## What's in it

- **The lineup** (home page): seven cut-out model photos arranged in depth, with parallax that follows the pointer. Clicking the front model opens a "shop the look" panel listing every piece, its price and its sizes.
- **The rail** (shop page and home page): every piece hangs on its own hanger from a wire, with a paper price tag. The shop has one rail each for dresses, shirts and tops, and trousers and skirts. Drag or scroll a rail sideways and the garments swing; hover one and it wobbles on its hook.
- **Product pages**: the garment floats on its hanger and swings when dragged. Pieces photographed from behind too can be turned around to see the back (tap Front / Back or swipe the garment). The color dots recolor it in place, with a smooth fade between colors.
- **Bag**: a slide-out bag that remembers its contents between visits and across tabs. Checkout is switched off; no payments are connected yet.

## Running it

Requires Node.js 22 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit and component tests (Vitest) |
| `npm run test:coverage` | The same, with a coverage report |
| `npm run test:e2e` | End-to-end tests in Chrome, desktop and mobile (Playwright) |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run cutout` | Cuts the models out of their photos (see below) |
| `npm run garments` | Lifts each garment off its photos (front and back) as neutral grey images the site recolors |

## Adding garments

Any garment can be added, not just the ones the lineup models wear: single pieces
photographed on their own (on a hanger, flat, on a ghost mannequin) or worn by a model.
Put a front photo (and a back photo, if you have one) with a short `product.json` in a
folder under `products/`, then run `npm run garments`. The garment engine detects
whether a person is in the photo, cuts the garment out, prepares it for live recoloring,
works out where its hanger goes and adds the product to the shop, where it hangs on the
clothesline, swings, tilts and turns around like every other piece.
Step-by-step guide and template: [`products/README.md`](products/README.md).

## Changing the store

- **Name and tagline**: `src/config/brand.ts`.
- **Products and looks**: `src/data/catalog.ts`. Each look is one model photo. Each product color points at the look whose model wears it, plus the slice of the photo (`top` and `bottom`, from 0 at the head to 1 at the feet) that frames the garment.

### Using your own photos

The current model photos are free stock photos from Unsplash, used as placeholders. Replace them with your own photoshoot before selling:

1. Shoot each outfit full length, head to toe, on a plain background.
2. Put the photos in the project, for example `photos/look-01.jpg`.
3. In `src/data/catalog.ts`, set that look's `photo.source` to the file path (for example `"photos/look-01.jpg"`) and update the credit.
4. Run `npm run cutout`. It removes the background on your computer (nothing is uploaded) and writes a transparent image to `public/models/`.
5. Run `npm run garments`. For each product it takes the photos listed under `photos` in `src/data/catalog.ts` (a `front` and, where you have one, a `back`), removes the person (an "invisible mannequin" shot) and writes `public/garments/`.
6. Adjust each product's `top` and `bottom` so the "worn by" crops frame the garment.

For the best product shots, photograph each garment on its own too (on a hanger or a ghost mannequin, in white or light grey) and use those instead of the ones lifted off the models.

## Before going live

- Replace the placeholder model photos with your own, and the product descriptions and measurements with real ones.
- Connect a store platform and a payment provider, then enable checkout in `src/components/bag/bag-drawer.tsx`.

## Photo credits

Model photos are from [Unsplash](https://unsplash.com) under the Unsplash License, by Minimalism, janilson furtado, Anton K Wibowo, Mediamodifier, Alexis Maxell, Or Hakim and Sẹ́gun Toríọlá. Product photos are from [Pexels](https://www.pexels.com) under the Pexels License, by Monstera Production, MART PRODUCTION, Marcelo Verfe, Engin Akyurt, Александр Слесарев, Karen Irala, Hải Nguyễn and Alexander Mass. Links to each photo are in `src/data/catalog.ts`, in each `products/<name>/product.json` and in the site footer.
