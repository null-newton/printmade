# Printmade

Generated, print-ready posters, exported as PDF or PNG. They are grouped into
collections (`COLLECTIONS` in `src/posters/registry.ts`); the header shows one
switcher per collection that opens its posters on hover or tap.

**Sky**

- **Star map** (`#/star-map`): the night sky for any place and moment.
- **Moon calendar** (`#/moon-calendar`): every phase of the moon for a year or a
  month, with one date circled. It reuses the star map's astronomy, themes and fonts.
- **Planet alignment** (`#/solar-system`): the solar system seen from above, each
  planet at its heliocentric longitude for a chosen date, with an optional zodiac ring.
  It uses the same planet engine (`heliocentricPositions` in `star-map/astro.ts`).
- **Daylight year** (`#/daylight`): sunrise, sunset and the three twilights for every
  day of a year at one place, as a year clock (each day a spoke, midnight at the
  centre) or a chart, with an optional marked day. Computed from the star map's Sun
  (`daylight/sun.ts`), following the time zone's daylight saving or standard time.
- **Sky event** (`#/sky-event`): a solar or lunar eclipse, or a meteor shower, drawn
  on the star map as seen from the buyer's place. Eclipses are found and their local
  circumstances computed in `sky-event/ephemeris.ts` (Meeus' Sun and main lunar
  terms, topocentric parallax), 1950–2099; the showers are the IMO's major annual
  ones, with the peak from the Sun's longitude and the best hour from the radiant's
  height and the dark of night. The eclipse phases and meteors are drawn through the
  star map renderer's `overlay` hook.

**Maps** (built on `src/posters/map/` and the shared `shared/PosterStudio.tsx` page)

- **City map** (`#/city-map`): the streets around a place as line art, with water,
  parks, railways, optional buildings and a pin/heart marker.
- **Contour map** (`#/topo-map`): elevation lines with optional hill shading and the
  highest point marked.
- **Route** (`#/route`): a GPX track (run, ride, hike, trip) on a contour or street
  background, with distance, climb, time and an elevation profile. The track is
  thinned to ~2,500 points and saved with the design.
- **Peaks & parks** (`#/peak`): 18 famous peaks and 10 national parks ready-made (`peak/peaks.ts`), or any
  place, as contours, layer tints (each contour band a step darker) or stacked ridgelines (west–east cuts
  through the elevation, nearer ones hiding those behind).
- **Depth map** (`#/depth-map`): a lake or sea in depth bands, depth lines and a shore line. Water comes
  from the tiles' water polygons; every separate body of water gets its own surface (sea level, or a lake's
  flat top), so depth is read against it (`depth-map/render.ts`, `depthsOf`). Only waters whose bottom is in
  the Terrain Tiles have depths: the oceans, NOAA's US coasts and the Great Lakes. Most other lakes come out
  flat (Lake Tahoe, Crater Lake), so they are not among the ready-made waters.
- **Places we've lived** (`#/places`): up to nine places with a name and years, on one map joined in order
  (straight or curved, numbered if wanted), or as a grid of little street maps.
- **Flight & runways** (`#/flight`): two places and the great circle between them, with the distance, on a
  world map with latitude/longitude lines; or one airport as a runway diagram (runways with their numbers
  at the right ends, taxiways, aprons; from the tiles' `aeroway` layer).
- **Marathon & race** (`#/race`): six big city marathons ready-made, or any GPX, with name, finish time,
  bib and kilometre (or mile) markers spread over the official distance.
- **Ski resort** (`#/ski-map`): pistes coloured by difficulty (European or North American colours) and
  lifts over the shaded mountain, with the height range of the slopes.

Map data:

- Streets come from [OpenFreeMap](https://openfreemap.org) vector tiles (OpenStreetMap
  data, OpenMapTiles schema; no key), decoded by a small reader in `map/geo.ts`.
- Elevation comes from the open [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
  on AWS (Terrarium PNGs).
- Posters print the data credit in the bottom margin.
- Ready-made marathon courses and ski resorts are baked by `node scripts/build-map-data.mjs [courses|ski] [id…]`:
  courses are routed on foot (routing.openstreetmap.de) through waypoints taken from each race's course
  map, into `src/posters/race/courses.json`; check a course against the organiser's current map before
  selling it, since courses change. Ski pistes and lifts come from Overpass into `public/data/ski/<id>.json`.
  Any other ski area is asked from Overpass at run time (the mail.ru mirror first: the main server is
  often at capacity), and the answer is kept in Cache Storage (`printmade-ski-v1`).

Caching, so maps don't reload or redraw needlessly:

- Fetched tiles go into the browser's Cache Storage (`printmade-tiles-v1`) and come
  from disk after a reload. Decoded tiles, map boxes and elevation grids are kept
  in memory (LRU).
- The drawn map layer is cached per design, so editing the words only redraws the text.
- Contour lines, hill shading and the highest point are computed once per elevation grid.
- The preview skips intermediate frames while a slow redraw would block a slider.

**Personal** (personal data → art; shared themes, layout and controls in `src/posters/personal/`)

- **Sound wave** (`#/sound-wave`): a voice note or song clip as bars, a smooth envelope,
  dots, a circle, mirrored outlines, a single pen line, a gradient-filled landscape,
  stacked ridges, a sunburst or a spiral, with optional player controls. Audio files (or a recording made in
  the page) are decoded in the browser into 4,000 loudness values; only those are saved
  with the design, never the sound. Any part of the clip can be shown.
- **Name pattern** (`#/name-pattern`): a name or word hashed (cyrb128) into a seed that
  draws Bauhaus blocks, Truchet tiles, broken rings or a spirograph. The same text always
  gives the same pattern; a variation number gives its siblings.
- **Life calendar** (`#/life-calendar`): a year per row and a week (or month) per mark,
  filled up to today or a chosen date, with milestones marked and named in the margin.
- **Family tree & timeline** (`#/family-tree`): typed as plain text (`family-tree/layout.ts`).
  Trees indent children under parents and join partners with `&`; they are laid out top
  down or left to right, whichever gives larger type. Timelines take one `date — moment`
  per line.
- **Birth poster** (`#/birth-poster`): name, weight, length and time of birth under the star
  map or the moon of that night at the birth place. The sky comes from the star map's
  `drawSky` (the disc, ring and all, without the star map's own page layout), the moon
  from `moon-date`. Weight and length are kept in grams and cm; lb/oz and inches are shown
  on request.
- **Heartbeat** (`#/heartbeat`): an ECG line drawn as a plain line, a line that turns into
  a heart, a trace on ECG paper or a ring. Without a file the beats are synthesised from
  the heart rate (`heartbeat/ecg.ts`, P-QRS-T as Gaussian bumps with a little beat-to-beat
  change); with an ECG CSV (Apple Health's `electrocardiograms/ecg_*.csv`, or one value per
  line) the real trace is used, cleaned of baseline wander and kept at 250 Hz, and its
  heart rate measured from the R peaks.
- **Song poster** (`#/song`): a music player in Printmade's own style: the lyrics the buyer
  types on the cover, title, artist, a heart, a small wave and the player controls (shared
  with the sound wave's `drawPlayer`). The wave comes from an optional audio file
  (72 values kept) or is made up from the title.
- **Chess game** (`#/chess`): a game in PGN, every move a line or arc from square to square
  (white in ink, black in the accent), with the final position and the move list if wanted.
  `chess/game.ts` replays the notation with enough chess rules (pins, castling, en passant,
  promotion) to find each move's squares, and says where an unreadable game stops. Four
  famous games are built in.
- **Year in sport** (`#/activity-year`): many GPX files at once (a Strava export's
  `activities` folder), each kept as ~160 points and its figures (at most 800). Shown as
  every route side by side, all routes on one map, or a calendar of dots, with totals.
  Strava's `.fit.gz` files are not read.
- **Fingerprint** (`#/fingerprint`): ridge lines grown from a name (a whorl, loop or arch
  field around a core, warped by seeded noise) or traced from a photo/scan (local contrast,
  kept as a small 8-bit grid), both through the map's marching squares, chained into lines,
  with small breaks along the ridges. Ridges can be lines or filled bands; two prints lean
  together into a heart.

**Typographic**

- **Coordinates** (`#/coordinates`): a place's latitude and longitude set big (decimal or
  degrees/minutes/seconds), with its name and a date; stacked, centred, or as an outlined
  background.
- **Elements name** (`#/element-name`): a name spelled with periodic-table tiles
  (`element-name/elements.ts` holds the 118 elements). Each word gets the fewest tiles;
  letters no symbol covers (J, Q) get a plain dashed tile.
- **Word art** (`#/word-art`): a story or a list of words as a word cloud (sized by how
  often each word comes up, chosen words first and in the accent colour) or as justified
  text flowing line by line, inside a heart, circle, star, house, typed letters/number, or
  the outline of a city, region or country (Nominatim reverse lookup with
  `polygon_geojson`, `boundaryAt` in `lib/location.ts`). The shape is rasterised to a
  mask; `word-art/layout.ts` packs the words into it, seeded by the text.
- **Morse, braille & binary** (`#/code-name`): a name in International Morse, grade-1
  braille cells (digits with the number sign) or the 8-bit code of each character, in
  columns, rows or around a circle (`code-name/codes.ts`).
- **Neighbourhoods** (`#/city-type`): a city in the names of its neighbourhoods,
  districts and nearby villages (OpenStreetMap `place=*` nodes from Overpass, via the
  shared `map/overpass.ts`), placed where they are, set as a justified list, or stacked
  full width. Names can be left out or added by hand.

## Collection pages

The home page (`#/`, `src/pages/HomePage.tsx`) shows the name and a button per collection; the logo links to it.
Each collection has a shop-like page at `#/collection/<id>` (`src/pages/CollectionPage.tsx`):
a hero from the collection's `headline` and `intro` in the registry, a card per poster type
and links to the other collections. Clicking a collection in the header opens its page;
hovering it (with a mouse) shows the quick menu.

The cards show `public/thumbs/<lang>/<id>.jpg`: each poster in its default design, in English
and Dutch. To remake them after changing a poster, open the poster with `?sample`
(`#/star-map?sample`): saved settings are then neither read nor written, and on the dev server
the preview has no watermark. Save the preview canvas at 520 px wide as JPEG (the tab must be in
front: the preview draws on animation frames).

Logged-in users' designs are saved in Printmade's own Supabase project (see
"Supabase setup" below); guests' designs stay in the browser.

## Ordering prints (shop)

Every poster can be ordered as an art print, a framed print or a textile poster, produced and shipped by
[Print API](https://www.printapi.nl) with its payment links ("Betaal-links"). The code is in `src/shop/`.

The customer flow:

1. **Studio → "Order print"** (`shop/ui.tsx`, `OrderPrint`): product (art print, framed, textile),
   size, quantity. Adding renders the print-ready vector PDF
   (`renderPrintPdf`), uploads it and puts the design in the cart.
2. **Cart** (`#/cart`): quantities, edit/remove, shipping estimate per country.
3. **Checkout** (`#/checkout`): email, shipping and billing address, terms. Creates the order and
   sends the customer to Print API's payment page.
4. **Order status** (`#/order/<id>`, Print API's `returnUrl`): paid / waiting / cancelled, then
   paid → in production → shipped with track & trace. Paid prints leave the cart.
5. **Your orders** (`#/orders`): orders placed from this browser.

Products, sizes and prices are in `shop/catalog.ts`; prices must match the sale prices set in the
Print API portal ("Betaalscherm"). Sizes no product is sold in stay download-only.

The server side is one interface (`ShopApi` in `shop/api.ts`). With `VITE_SHOP_BACKEND=mock` (the
default) a mock stands in, including a test payment page at `#/pay/<id>`. With `supabase`, print
PDFs go to the `print-files` bucket and the `shop` Edge Function (actions `quote`, `create-order`,
`get-order`) talks to Print API; see "Print shop setup" below. `SPECS` in `shop/catalog.ts` maps
each product and size to a Print API product id, options, bleed and price: art prints are posters
in A4, A3, A2 and 50 × 70 cm, framed prints are "Foto in lijst" in 30 × 40, 40 × 50 and 50 × 70 cm,
textile posters come in 30 × 30, 40 × 40 and 60 × 60 cm. 50 × 50 cm and the inch sizes stay
download-only.

## Terms and privacy

Printmade has its own Terms of Sale & Use (`#/terms`) and Privacy Policy (`#/privacy`), in English
and Dutch, in `src/legal/content.ts`. They cover the site, accounts and the print shop (Belgian
consumer law: no right of withdrawal for personalised goods, two-year legal guarantee). Footers,
sign-up, the terms dialog and checkout link to them. Fill in `BUSINESS.address` and
`BUSINESS.enterpriseNumber` before taking real orders.

Sign-ups and the terms dialog record acceptance of `TERMS_VERSION` / `PRIVACY_VERSION` from
`content.ts`. When either document changes, bump its version there **and** in the database, in a
new migration:

```sql
update private.current_legal set terms_version = '…', privacy_version = '…';
```

Logged-in users are then asked to accept again before their designs save. Until both sides match,
nobody can accept, so deploy the site right after the migration.

The account menu has **Download my data** (JSON of everything stored about the account) and
**Delete account** (asks for the password again, then deletes the login and saved designs).

## Run it

```sh
cp .env.example .env   # VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY of Printmade's project
npm install
npm run dev            # http://localhost:5174
```

Without Supabase credentials the studio still works, and designs are kept in the browser.

## Supabase setup

Printmade has its own Supabase project; the schema is in `supabase/migrations/`.

1. **Database:** run `supabase/migrations/202612010001_init.sql` once (SQL Editor, or
   `supabase link --project-ref <ref>` then `supabase db push`). It creates `accounts`,
   `legal_acceptances`, `poster_settings` (one row per user and poster `appId`, at most
   256 KB each and 200 per user) and the RPCs the site calls: `account_access`,
   `accept_current_terms`, `export_own_data`, `delete_own_account`. New poster types need
   no migration.
2. **API keys:** Project Settings → API. Put the URL and anon key in `.env` and in the
   repository's GitHub secrets `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (used by
   the deploy workflow).
3. **Auth → URL Configuration:** set **Site URL** to the live site and add it (and
   `http://localhost:5174` for development) to **Redirect URLs**, so confirmation emails
   send people back here.
4. **Auth → Sign In / Providers:** keep email sign-up and **Confirm email** on.
5. **Suspending an account:** set `suspended = true` on its row in `public.accounts`
   (Table Editor). It can still read, export and delete its data, but not save.

## Print shop setup

The server side lives in `supabase/functions/` (`shop`, `printapi-webhook`, shared
`_shared/printapi.ts`) and `supabase/migrations/202612010002_shop.sql`.

1. **Database and bucket:** apply the migration (`supabase db push`, or paste it into the SQL
   Editor). It creates the private `print-files` bucket (PDF only, 50 MB; anyone may upload,
   nobody may read back) and `shop_orders`, written only by the Edge Functions.
2. **Secrets:** with your Print API keys (portal → Applications):

   ```sh
   supabase secrets set PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=… \
     SITE_ORIGINS=https://your-site.example,http://localhost:5174
   ```

   `PRINTAPI_BASE_URL` defaults to `https://test.printapi.nl/v2`; set it to the live URL once
   Print API gives you a live account. `SITE_ORIGINS` lists where customers may return to after
   paying.
3. **Deploy the functions:** `supabase functions deploy shop` and
   `supabase functions deploy printapi-webhook` (both run without JWT verification, set in
   `config.jsonc`).
4. **Print API portal → Applications → Configure:** turn on the payment screen (payment links)
   and set the webhook URL to `https://<project-ref>.supabase.co/functions/v1/printapi-webhook`.
   Under product offers, set sale prices so that product + options add up to the prices in `SPECS` in
   `shop/catalog.ts` (A2 includes the `laminate_gloss` option): `create-order` cancels any
   order whose Print API amount differs from what the customer saw. Do this in the test and
   the live portal.
5. **Products:** `SPECS` in `shop/catalog.ts`. To list what an account offers:

   ```sh
   PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=… node scripts/printapi-products.mjs poster
   ```
6. **Switch on:** `VITE_SHOP_BACKEND=supabase` in `.env`, and as the repository variable
   `VITE_SHOP_BACKEND` (Settings → Secrets and variables → Actions → Variables) for the deploy.

Old print files are deleted every night by the `cleanup-print-files` function (files older
than 60 days, except those of orders from the last 30 days); setting it up is step 1 of
[LAUNCH.md](LAUNCH.md), which also lists the steps from the mock shop to real orders.

## Adding a poster type

1. Create `src/posters/<id>/` with a component that renders the full page (see
   `star-map/Studio.tsx`: top bar with `BrandMark`, editor on the left, poster on
   the stage on the right).
2. Register it in [src/posters/registry.ts](src/posters/registry.ts) with its
   `collection`. It is then reachable at `#/<id>` and listed in that collection's
   header menu. New posters can use `shared/PosterStudio.tsx` (as the map posters
   do) and only supply their steps and a `draw` function.
3. Pick an `appId` (lowercase letters, digits and dashes): logged-in users' settings are
   saved under it in `poster_settings`. Never rename it afterwards.

Shared pieces live in `src/components/` (form controls, brand mark),
`src/auth/` (login, terms, account menu) and `src/hooks/useCloudConfig.ts`
(account sync with a browser fallback).

## Renaming

The site name is set in [src/lib/brand.ts](src/lib/brand.ts) and in the
`<title>` of `index.html`.

## Star map data

Star catalogue, constellation figures and star names come from
[d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD-3-Clause),
compacted by `npm run star-data`. Planets, the Moon and the Milky Way are
computed in `src/posters/star-map/astro.ts`.

## Place search

Every poster uses `src/components/PlaceSearch.tsx`, backed by `src/lib/location.ts`.
It accepts:

- town names (Open-Meteo geocoding, which also gives the time zone)
- street addresses, including ones copied from Google Maps (Nominatim and Photon,
  both OpenStreetMap; Nominatim is limited to one request a second)
- plus codes, full (`6P5G53JR+7M`) or short with a town (`53JR+7M Pecatu, Bali`),
  decoded locally
- coordinates (`-8.8193, 115.0917`, `8°49'09.3"S 115°05'30.4"E`, `50,8467 4,3525`)
  and Google/Apple/OpenStreetMap map links

Coordinates and plus codes are named by a Nominatim reverse lookup. Results without a
time zone get one from Open-Meteo's forecast API when they are picked.
