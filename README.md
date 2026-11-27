# Printmade

Generated, print-ready posters, exported as PDF or PNG:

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

Printmade shares Toolbox's Supabase project: the same login, terms
acceptance, access rules and saved settings. A star map design saved here
also appears in Toolbox's Star Map tool, and vice versa.

## Run it

```sh
cp .env.example .env   # same VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY as Toolbox
npm install
npm run dev            # http://localhost:5174
```

Without Supabase credentials the studio still works, and designs are kept in the browser.

## Supabase setup (shared with Toolbox)

- **Database:** nothing new. Settings are stored in `utility_configs` under each
  poster type's `appId`. Each `appId` needs a row in `public.app_rules`; the star
  map's row comes from Toolbox's `202611270001_star_map.sql` migration.
  The moon calendar (`moon-calendar`) still needs its row: until it exists, logged-in
  users' moon calendar settings are not saved to their account. The same goes for
  the planet alignment (`solar-system`), daylight year (`daylight`) and sky event
  (`sky-event`) posters.
- **Auth → URL Configuration:** add this site's URL (and `http://localhost:5174`
  for development) to **Redirect URLs**. Otherwise confirmation emails for sign-ups
  made here send people back to Toolbox's Site URL.
- **Terms:** sign-ups record `TERMS_VERSION` / `PRIVACY_VERSION` from
  [src/lib/supabase.ts](src/lib/supabase.ts). Keep these equal to
  `toolbox/src/legal/content.ts`. Terms, Privacy and account management (data
  export, deletion) link to Toolbox (`VITE_ACCOUNT_SITE`).

## Adding a poster type

1. Create `src/posters/<id>/` with a component that renders the full page (see
   `star-map/Studio.tsx`: top bar with `BrandMark`, editor on the left, poster on
   the stage on the right).
2. Register it in [src/posters/registry.ts](src/posters/registry.ts). It is then
   reachable at `#/<id>`.
3. Pick an `appId` and add a migration in Toolbox inserting it into
   `public.app_rules` so logged-in users can save.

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
computed in `src/posters/star-map/astro.ts`. Place search uses the Open-Meteo
geocoding API.
