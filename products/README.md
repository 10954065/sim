# Adding a garment

Every garment in this folder gets the full 3D treatment on the site: it hangs on the
rail and swings, floats and tilts on its product page, turns around to show its back,
and changes color in place.

Photograph each garment on its own, the way it looks in a shop: on a hanger against a
plain wall, or laid flat on a plain surface. Not worn by a person: the engine warns you
if a photo looks worn.

1. Copy `_template` to a new folder named after the product, in lowercase words joined
   by dashes, for example `products/linen-overshirt/`.
2. Put the photos in that folder: `front.jpg` and, if you have one, `back.jpg`
   (`.png` and `.webp` work too). Use a plain background that contrasts with the
   garment, show the whole piece, and keep hands and other clothes out of the shot.
   A shadow on the wall behind it is fine: the engine leaves it out. A photo of the
   back makes the Front / Back turn appear on the product page.
3. Edit `product.json`:
   - `category`: `"tops"` for shirts, blouses, knits and jackets (shoulder hanger),
     `"bottoms"` for trousers, jeans and skirts (clip hanger), or `"dresses"` (shoulder hanger).
   - `type`: the section of its rail it hangs in, behind a divider like the ones on a
     shop rail. Tops: `"tees"`, `"shirts"`, `"knitwear"` or `"jackets"`. Bottoms:
     `"jeans"`, `"trousers"`, `"skirts"` or `"shorts"`. Dresses: `"day-dresses"` or
     `"evening-dresses"`. To add a section, add it to `src/data/garment-types.ts`.
   - `price`: in dollars.
   - `colors`: every color you sell. With `"recolor": true` the site recolors one
     photo into each of them, so a white or light grey garment photographs best.
   - `"recolor": false` keeps the photo's own colors, for prints, patterns and
     multicolor pieces. List just the one color it comes in.
   - `"hanger": false` if the photo already shows the garment on a hanger, so the
     site does not draw a second one: the garment swings from the photo's own hook.
     Only the garment is recolored, not the hanger.
   - `length`: how far the piece hangs below its hanger, in cm (folded jeans hang about
     half their length). It sets the piece's size on the rails, so shorts hang higher
     than trousers. Leave it out for 70 (tops), 100 (bottoms) or 105 (dresses).
   - `sizes` is optional; leave it out for S–XL (tops), 28–34 (bottoms) or XS–L (dresses).
   - Photos can also be free stock photos by id, like `"pexels:1234567"`; add a
     `credit` with `photographer`, `site` and `url` so the site credits them. If the
     back photo has a different photographer, give it its own credit:
     `"back": { "photo": "back.jpg", "credit": { ... } }`.
4. Run `npm run garments`. It checks `product.json` and explains any problem, cuts the
   garment out on your computer (nothing is uploaded), works out where the hanger goes,
   and adds the product to the shop. Then `npm run dev` to see it.

Folders starting with `_` are ignored.
