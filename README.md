# STANDSTILL

A clothing storefront that shows its pieces the way they look in a real shop: hanging on hangers, at their real size. The home page opens with a lookbook of real models in a row with depth: the model at the front is sharp and full size, the others step back, shrink, blur and turn toward the centre. Below it, and on the shop page, every piece for sale hangs on a rail.

## What's in it

- **The lookbook** (home page): seven cut-out model photos arranged in depth, with parallax that follows the pointer. Clicking the front model opens a card with the look's name, a note on how it's worn and the photo credit. The looks are for inspiration; nothing in them is for sale.
- **The rail** (shop page and home page): every piece is a real garment photographed on its own, on a hanger or laid flat, and hangs from a wire with a paper price tag. Pieces keep their real size against each other, so shorts hang well above trousers. The shop has one rail each for dresses, shirts and tops, and trousers and skirts, and each rail is sorted into sections (day and evening dresses; T-shirts, shirts, knitwear and jackets; jeans, trousers, skirts and shorts), each behind a round divider on the wire like the ones in a shop. Links above the shop jump to a rail, and links above each rail slide it to a section. Drag or scroll a rail sideways and the garments swing; hover one and it wobbles on its hook.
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
| `npm run cutout` | Cuts the lookbook models out of their photos (see below) |
| `npm run garments` | Cuts each garment out of its photos (front and back) and adds it to the shop |

## Adding garments

Every product is a real garment photographed on its own: on a hanger, or laid flat.
Put a front photo (and a back photo, if you have one) with a short `product.json` in a
folder under `products/`, then run `npm run garments`. The garment engine cuts the
garment out (with its hanger, if the photo has one, and without the shadow it casts on
the wall), prepares it for live recoloring, works out where its hanger goes and adds the
product to the shop, where it hangs on the rail, swings, tilts and turns around like
every other piece. It warns you if a photo looks like someone is wearing the garment.
Step-by-step guide and template: [`products/README.md`](products/README.md).

## Changing the store

- **Name and tagline**: `src/config/brand.ts`.
- **Products**: one folder each under `products/` (see above).
- **Rails and sections**: `CATEGORIES` in `src/data/catalog.ts` names the rails and their order; `src/data/garment-types.ts` lists the sections each rail is sorted into.
- **Lookbook**: `LOOKS` in `src/data/catalog.ts`. Each look is one model photo with a name and a short note.

### Using your own photos

The current photos are free stock photos, used as placeholders. Replace them with your own before selling:

- **Products**: photograph each piece on its own, on a hanger against a plain wall or laid flat on a plain surface, front and back. Put the photos in the product's folder and run `npm run garments`.
- **Lookbook**: shoot each outfit full length, head to toe, on a plain background, and put the photos in the project (for example `photos/look-01.jpg`). In `src/data/catalog.ts`, set that look's `photo.source` to the file path and update the credit, then run `npm run cutout`. It removes the background on your computer (nothing is uploaded) and writes a transparent image to `public/models/`.

## Before going live

- Replace the placeholder photos with your own, and the product descriptions and measurements with real ones.
- Connect a store platform and a payment provider, then enable checkout in `src/components/bag/bag-drawer.tsx`.

## Photo credits

Model photos are from [Unsplash](https://unsplash.com) under the Unsplash License, by Minimalism, janilson furtado, Anton K Wibowo, Mediamodifier, Alexis Maxell, Or Hakim and Sẹ́gun Toríọlá. Product photos are from [Pexels](https://www.pexels.com) under the Pexels License, by Marcelo Verfe, Alexander Mass, Polina Chistyakova, Ali Babajahdi, Hanna Pad, Mr. Mockup, mockupbee, Engin Akyurt, Skylar Kang and Mica Asato. Links to each photo are in `src/data/catalog.ts`, in each `products/<name>/product.json` and in the site footer.
