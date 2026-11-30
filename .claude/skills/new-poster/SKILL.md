---
name: new-poster
description: How Printmade poster types are built (registry, PosterStudio, render function, map engine, personal-art helpers, thumbnails, README). Use before adding a new poster type or extending an existing one, instead of re-exploring src/posters.
---

# Adding or changing a Printmade poster

Read this instead of surveying `src/posters/`. Open only the files you will copy from or change.
If something below no longer matches the code, fix this file in the same change.

## Anatomy of a poster type

Each type lives in `src/posters/<id>/`:

- `Studio.tsx`: exports `Studio()`. The editor steps and config. Copy the closest existing one.
- `render.ts`: a pure `render<Name>(canvas, width, height, options, watermark?)`. Map posters often keep it inside `Studio.tsx`.
- Optional domain files (`geo.ts`, `game.ts`, `tides.ts`, …) for the data and maths.

To register one, add an entry to `POSTER_TYPES` in `src/posters/registry.ts`:
`{ id, appId, collection, name{en,nl}, description{en,nl}, component: lazy(() => import('./<id>/Studio').then(m => ({ default: m.Studio }))) }`.
Routing (`#/<id>`) and the header menus pick it up automatically (`src/App.tsx`).
Collections are `sky | map | personal | type`. Edit the collection's `intro` copy if the new type changes what it covers.
`appId` is the Supabase `utility_id`. Saving while logged in needs a row in `public.app_rules`, which lives outside this repo. Tell the user to add it.

## Studio pattern

```tsx
const t = useT(STR)                       // STR = { en: {...}, nl: {...} }; every string comes in EN and NL
const { lang } = useLang()                // from src/i18n/LanguageContext
const fontsReady = usePosterFonts()       // shared/fonts
const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, { ...defaults, paper: 'a3', dpi: 300, presets: [] as Preset[] })
const options = useMemo(() => ({ ... }), [...])
const draw = useCallback((c, w, h, wm?) => { void fontsReady; renderX(c, w, h, options, wm) }, [options, fontsReady])
return <PosterStudio appId config setConfig loading saving error steps draw ready loadingText background
  momentKeys={[/* place/words keys, left out of "style only" saved designs */]} fileName pdfTitle footer status />
```

- Steps are `{ id, label, content }`. Each step's content is a `<Section>` that opens with an `h2.font-display text-3xl` and a lead `p.text-sm text-muted`.
- Controls come from `components/controls`: `Field, Section, Switch, Segmented, Slider (scale="log"), AutoText`. Use `AutoText` for a value that follows a default until the user edits it (`null` means auto).
- Use `PlaceSearch` (`components/PlaceSearch`) to pick a place. It gives `{ place, lat, lon, tz }`. `allTimeZones()` and `dms()` come from `star-map/time`.
- `ThemeGrid` and `PaperSelect` come from `shared/PosterStudio`. Paper sizes are in `posters/print.ts` (`PAPERS`).
- `PosterStudio` handles preview, hover zoom, export (vector PDF via `shared/vectorPdf`, PNG), saved designs, ordering prints and the watermark. Don't reimplement any of them.

## Drawing helpers

- `star-map/render`: `FONTS` (playfair, cormorant, montserrat, josefin, script, mono), `drawTextBlock` (title, subtitle and lines under the art), `drawWatermark`, `rgba`.
- **Personal or abstract posters**: use `personal/art.ts`: `ART_THEMES`/`ArtPalette`, `artLayout(W,H,poster)`, `begin()` (sizes the canvas and paints the paper), `finishPoster()` (frame, text, watermark), `hash128`/`rng` for seeded randomness, and `wrap()`. `personal/ui.tsx` has `StyleStep` (themes, font, paper, colours) and the shared text step.
- Size everything from `L.unit` (= min(w,h)/1000) so the preview and print-size exports match.

## Map engine (`src/posters/map/`)

`geo.ts` works in Web Mercator metres throughout:

- `bboxAround(lat, lon, halfWkm, halfHkm)` and `boxSizeKm(box)`. `projector(lat, lon, cx, cy, pxPerKm)` returns `{x(mx), y(my), k}`. Use `mercX`/`mercY` to go from lon/lat to metres.
- `fetchMapData(box, detail)`: OpenFreeMap vector tiles (OpenMapTiles schema), decoded by a small built-in MVT reader. It reads the layers `transportation, water, waterway, park, landcover, building, aeroway`. `MapData` holds roads by class, rails, waterways, water polygons, `shores` (water edges without tile-cut seams; stroke these, never the polygons), green, buildings, `aerialways`, `runways` (`{ref, line}`), `taxiways` and `aprons`. A wide box (a continent or the world) steps the zoom down to at most 48 tiles. To read another layer (for example `boundary`), extend `LAYERS`, `TileParts` and `MapData`.
- `fetchElevation(box, samples)`: Terrarium PNGs from AWS (includes ocean bathymetry). `smooth()`, `niceInterval()`, `contours()` (marching squares).
- GPX: `parseGpx`, `trackFrom` (thins to about 2,500 points and computes the stats), `trackBox`.
- Caching is built in: Cache Storage `printmade-tiles-v1`, in-memory LRUs, and `Lru`/`memo` for anything new.

`hooks.ts`: `useMapData(box|null, detail)`, `useMapDataList(boxes|null, detail)` and `useElevation(box|null, samples)` debounce and return `{data, loading, error}`. `useLoaded(key|null, load, delay)` does the same for any other promise (the ski poster loads pistes through it).

`render.ts`:

- `MAP_THEMES`/`MapPalette` (minimal, noir, paper, midnight, blueprint, forest, blush).
- `mapLayout(W,H,shape,poster,profile)` with `rect | circle | full`. `clipToMap`, `drawMapBorder`, `drawFrame`, `drawText`, `drawCredit` (required: `© OpenStreetMap contributors` or `Elevation: Terrain Tiles (Mapzen, AWS)`), `finish`.
- `drawLayer(ctx, key, W, H, fn)` caches the map layer per design. The key must include `idOf(data)` and every style input. Text is drawn outside it.
- `drawStreets`, `drawContours` (contours, sea fill, hillshade; computed once per grid), `peakIn`/`drawPeak`, `drawMarker` (pin, heart, dot), `drawRoute`, `drawProfile`.
- Lower-level helpers: `addLine`, `fillPolygons`, `mix` (returns `rgb()`), `hexRgb`, `perGrid` (memoise per grid object), `gridImage`/`putGridImage` (a per-cell raster aligned to the elevation grid), `sampleGrid` (bilinear elevation at mercator metres), `unproject`, `SEA`.

`ui.tsx` holds the shared steps of the newer map posters. `MapStyleStep` covers theme, font, paper, shape and the custom colours you pick by key. `MapTextStep` covers title, dedication, your own fields, layout and frame. `PresetChips` shows ready-made picks as chips. `format.ts` has `splitPlace` and `metres` (they live outside `ui.tsx` for fast refresh).

Reference studios:

- `topo-map/Studio.tsx`: place and contours.
- `city-map/Studio.tsx`: streets.
- `route/Studio.tsx`: GPX upload, fit to track, profile.
- `peak/`: presets plus `MapStyleStep`, the shortest of the newer ones.
- `depth-map/`: water mask and per-lake surface.
- `places/`: a list of places, one map or a grid of maps.
- `flight/`: great circle, runway diagram.
- `race/`: baked courses, distance markers.
- `ski-map/`: baked or Overpass data, legend.
- `activity-year/`: many GPX files.

## External data notes

- Overpass: overpass-api.de is often at capacity (502). The mail.ru mirror (`https://maps.mail.ru/osm/tools/overpass/api/interpreter`) answers, and both send CORS headers. Bake ready-made data with `scripts/build-map-data.mjs` (it writes `public/data/…` or a JSON next to the poster). Runtime queries go mirror first, with backoff and Cache Storage (see `ski-map/ski.ts`).
- Foot routing for courses: `routing.openstreetmap.de/routed-foot/route/v1/driving/…`. Waypoints a little off the road leave out-and-back spurs, and the script cuts them. Plot a baked course before trusting it.
- Terrain Tiles bathymetry covers the oceans, NOAA's US coasts and the Great Lakes. Most lakes are flat surfaces.

## Finishing a new poster

1. Write the EN and NL strings, then register the poster in `registry.ts`.
2. Add thumbnails: open `#/<id>?sample` on the dev server, where saved settings are ignored and there's no watermark. Save the preview canvas at 520 px wide as JPEG to `public/thumbs/en/<id>.jpg` and `public/thumbs/nl/<id>.jpg`. Set the language with `localStorage['printmade:lang']`.
   - The tab must be in front, because the preview draws on `requestAnimationFrame`. A background tab gives a blank canvas (about 1.6 kB).
   - Wait for the status spinner to go before saving.
   - One way to get the bytes to disk: a throwaway local `http` server that receives a `text/plain` POST (that avoids the CORS preflight).
   - Hash-only navigation doesn't reload modules after an edit. Change the query string (`/?t=2#/id?sample`) to get a full reload.
   - The preview's hover zoom (scale 2.6) stays on while the mouse is over the poster. Dispatch `pointerout` on `.cursor-zoom-in` before taking a screenshot.
3. Add a README entry under the right collection heading, in the style of the existing ones: what it shows and where its data comes from.
4. Verify in the dev server (`.claude/launch.json` → `printmade`, port 5174), then run `npm run build` and `npm run lint`.
5. Commit as "N new <Collection> posters: a, b, c" with a bullet per poster, as in earlier commits.
