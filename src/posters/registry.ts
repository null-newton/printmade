import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export type CollectionId = 'sky' | 'map' | 'personal' | 'type'

/** Poster types are grouped into collections; the header shows one switcher per collection. */
export interface Collection {
  id: CollectionId
  name: { en: string; nl: string }
  /** headline and intro on the collection page (#/collection/<id>) */
  headline: { en: string; nl: string }
  intro: { en: string; nl: string }
}

export const COLLECTIONS: Collection[] = [
  { id: 'sky', name: { en: 'Sky', nl: 'Hemel' },
    headline: { en: 'The sky, as it was', nl: 'De hemel, zoals hij was' },
    intro: { en: 'Stars, moons, planets and daylight, computed for the exact place and moment that mattered to you.', nl: 'Sterren, manen, planeten en daglicht, berekend voor de plek en het moment dat voor jou telde.' } },
  { id: 'map', name: { en: 'Maps', nl: 'Kaarten' },
    headline: { en: 'The places that shaped you', nl: 'De plekken die je vormden' },
    intro: { en: 'Streets, mountains, marathons, ski slopes, sea depths and the flights between you, drawn as clean line art from open map data.', nl: 'Straten, bergen, marathons, skipistes, zeediepten en de vluchten tussen jullie, getekend als strakke lijnkunst uit open kaartgegevens.' } },
  { id: 'personal', name: { en: 'Personal', nl: 'Persoonlijk' },
    headline: { en: 'Your story, made visible', nl: 'Jouw verhaal, zichtbaar gemaakt' },
    intro: { en: 'A voice, a heartbeat, a birth, a fingerprint, a year of runs: the things only you have, turned into art for the wall.', nl: 'Een stem, een hartslag, een geboorte, een vingerafdruk, een jaar lopen: wat alleen jij hebt, omgezet in kunst voor aan de muur.' } },
  { id: 'type', name: { en: 'Typographic', nl: 'Typografie' },
    headline: { en: 'Said in letters', nl: 'Gezegd in letters' },
    intro: { en: 'Big numbers and bold letters: the coordinates of your place, your story shaped like a heart, your name in Morse or built from the elements, your city in the names of its neighbourhoods.', nl: 'Grote cijfers en stevige letters: de coördinaten van jouw plek, jullie verhaal in de vorm van een hart, je naam in morse of opgebouwd uit de elementen, je stad in de namen van haar wijken.' } },
]

export const collection = (id: string) => COLLECTIONS.find((c) => c.id === id)

/**
 * Every generated poster type lives in src/posters/<id>/ and is registered
 * here. `appId` is the poster_id its settings are saved under in Supabase
 * (public.poster_settings): lowercase letters, digits and dashes, at most 40.
 * Changing it orphans designs already saved under the old id.
 */
export interface PosterType {
  id: string
  appId: string
  collection: CollectionId
  name: { en: string; nl: string }
  description: { en: string; nl: string }
  component: LazyExoticComponent<ComponentType>
}

export const POSTER_TYPES: PosterType[] = [
  {
    id: 'star-map',
    appId: 'star-map',
    collection: 'sky',
    name: { en: 'Star map', nl: 'Sterrenkaart' },
    description: { en: 'The night sky for any place and moment.', nl: 'De sterrenhemel voor elke plek en elk moment.' },
    component: lazy(() => import('./star-map/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'moon-calendar',
    appId: 'moon-calendar',
    collection: 'sky',
    name: { en: 'Moon calendar', nl: 'Maankalender' },
    description: { en: 'Every phase of the moon for a year or a month, with your date circled.', nl: 'Elke maanfase van een jaar of een maand, met jouw datum omcirkeld.' },
    component: lazy(() => import('./moon-calendar/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'solar-system',
    appId: 'solar-system',
    collection: 'sky',
    name: { en: 'Planet alignment', nl: 'Planetenstand' },
    description: { en: 'The solar system from above, every planet where it stood on your date.', nl: 'Het zonnestelsel van bovenaf, elke planeet waar ze stond op jouw datum.' },
    component: lazy(() => import('./solar-system/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'daylight',
    appId: 'daylight',
    collection: 'sky',
    name: { en: 'Daylight year', nl: 'Daglichtjaar' },
    description: { en: 'Every sunrise and sunset of a year, for one place.', nl: 'Elke zonsopkomst en zonsondergang van een jaar, voor één plek.' },
    component: lazy(() => import('./daylight/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'sky-event',
    appId: 'sky-event',
    collection: 'sky',
    name: { en: 'Sky event', nl: 'Hemelgebeurtenis' },
    description: { en: 'An eclipse or meteor shower, drawn on the sky as seen from your place.', nl: 'Een verduistering of meteorenregen, getekend op de hemel zoals jij hem zag.' },
    component: lazy(() => import('./sky-event/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'moon-date',
    appId: 'moon-date',
    collection: 'sky',
    name: { en: 'Moon on your date', nl: 'Maan op jouw datum' },
    description: { en: 'One large moon in its exact phase on the night that mattered.', nl: 'Eén grote maan in haar exacte fase op de avond die ertoe deed.' },
    component: lazy(() => import('./moon-date/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'birth-chart',
    appId: 'birth-chart',
    collection: 'sky',
    name: { en: 'Birth chart', nl: 'Geboortehoroscoop' },
    description: { en: 'The sky on your birthday: Sun, Moon and planets in the zodiac.', nl: 'De hemel op je verjaardag: zon, maan en planeten in de dierenriem.' },
    component: lazy(() => import('./birth-chart/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'analemma',
    appId: 'analemma',
    collection: 'sky',
    name: { en: 'Sun path', nl: 'Zonnebaan' },
    description: { en: "The Sun's path over your house through a year, with its figure-eight analemma.", nl: 'De baan van de zon boven je huis door het jaar, met haar acht-vormige analemma.' },
    component: lazy(() => import('./analemma/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'tide-calendar',
    appId: 'tide-calendar',
    collection: 'sky',
    name: { en: 'Tide calendar', nl: 'Getijdenkalender' },
    description: { en: 'A year or a month of tides for a coastal town, with spring and neap tides.', nl: 'Een jaar of een maand getijden voor een kustplaats, met springtij en doodtij.' },
    component: lazy(() => import('./tide-calendar/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'city-map',
    appId: 'city-map',
    collection: 'map',
    name: { en: 'City map', nl: 'Stadskaart' },
    description: { en: 'The streets around your place, as minimal line art.', nl: 'De straten rond jouw plek, als minimalistische lijntekening.' },
    component: lazy(() => import('./city-map/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'topo-map',
    appId: 'topo-map',
    collection: 'map',
    name: { en: 'Contour map', nl: 'Hoogtekaart' },
    description: { en: 'The shape of the land: elevation lines for any place.', nl: 'De vorm van het land: hoogtelijnen voor elke plek.' },
    component: lazy(() => import('./topo-map/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'route',
    appId: 'route',
    collection: 'map',
    name: { en: 'Route', nl: 'Route' },
    description: { en: 'Your run, ride or trip from a GPX file, with its stats.', nl: 'Je loop, rit of reis uit een GPX-bestand, met de cijfers.' },
    component: lazy(() => import('./route/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'peak',
    appId: 'peak',
    collection: 'map',
    name: { en: 'Peaks & parks', nl: 'Toppen & parken' },
    description: { en: 'A famous mountain or national park as contours, ridgelines or layer tints.', nl: 'Een bekende berg of nationaal park als hoogtelijnen, bergruggen of hoogtekleuren.' },
    component: lazy(() => import('./peak/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'depth-map',
    appId: 'depth-map',
    collection: 'map',
    name: { en: 'Depth map', nl: 'Dieptekaart' },
    description: { en: 'A lake or a stretch of sea in depth bands and depth lines.', nl: 'Een meer of een stuk zee in dieptebanden en dieptelijnen.' },
    component: lazy(() => import('./depth-map/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'places',
    appId: 'places',
    collection: 'map',
    name: { en: "Places we've lived", nl: 'Waar we woonden' },
    description: { en: 'Every home on one map, joined in order, or a little map for each.', nl: 'Elk thuis op één kaart, op volgorde verbonden, of een kaartje voor elk.' },
    component: lazy(() => import('./places/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'flight',
    appId: 'flight',
    collection: 'map',
    name: { en: 'Flight & runways', nl: 'Vlucht & banen' },
    description: { en: 'The line between two cities and the distance, or an airport as a runway diagram.', nl: 'De lijn tussen twee steden en de afstand, of een luchthaven als baanplan.' },
    component: lazy(() => import('./flight/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'race',
    appId: 'race',
    collection: 'map',
    name: { en: 'Marathon & race', nl: 'Marathon & wedstrijd' },
    description: { en: 'A big city marathon or your own race, with your time, bib and the kilometre markers.', nl: 'Een grote stadsmarathon of je eigen wedstrijd, met je tijd, borstnummer en de kilometers.' },
    component: lazy(() => import('./race/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'ski-map',
    appId: 'ski-map',
    collection: 'map',
    name: { en: 'Ski resort', nl: 'Skigebied' },
    description: { en: 'Every piste and lift of your resort over the shape of the mountain.', nl: 'Elke piste en lift van jullie skigebied over de vorm van de berg.' },
    component: lazy(() => import('./ski-map/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'sound-wave',
    appId: 'sound-wave',
    collection: 'personal',
    name: { en: 'Sound wave', nl: 'Geluidsgolf' },
    description: { en: 'A voice note or a song, drawn as its waveform.', nl: 'Een spraakbericht of een lied, getekend als zijn geluidsgolf.' },
    component: lazy(() => import('./sound-wave/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'name-pattern',
    appId: 'name-pattern',
    collection: 'personal',
    name: { en: 'Name pattern', nl: 'Naampatroon' },
    description: { en: 'A name turned into a pattern only that name makes.', nl: 'Een naam omgezet in een patroon dat alleen die naam maakt.' },
    component: lazy(() => import('./name-pattern/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'life-calendar',
    appId: 'life-calendar',
    collection: 'personal',
    name: { en: 'Life calendar', nl: 'Levenskalender' },
    description: { en: 'A life in weeks, with the moments that mattered marked.', nl: 'Een leven in weken, met de momenten die ertoe deden gemarkeerd.' },
    component: lazy(() => import('./life-calendar/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'family-tree',
    appId: 'family-tree',
    collection: 'personal',
    name: { en: 'Family tree & timeline', nl: 'Stamboom & tijdlijn' },
    description: { en: 'Your family or your story, typed as text and set in type.', nl: 'Je familie of je verhaal, getypt als tekst en mooi gezet.' },
    component: lazy(() => import('./family-tree/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'birth-poster',
    appId: 'birth-poster',
    collection: 'personal',
    name: { en: 'Birth poster', nl: 'Geboorteposter' },
    description: { en: 'Name, weight, length and time, under the stars or moon of the night they were born.', nl: 'Naam, gewicht, lengte en uur, onder de sterren of de maan van de nacht van de geboorte.' },
    component: lazy(() => import('./birth/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'heartbeat',
    appId: 'heartbeat',
    collection: 'personal',
    name: { en: 'Heartbeat', nl: 'Hartslag' },
    description: { en: 'A heartbeat line, from your heart rate or an ECG from your watch.', nl: 'Een hartslaglijn, uit je hartslag of een ECG van je horloge.' },
    component: lazy(() => import('./heartbeat/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'song',
    appId: 'song',
    collection: 'personal',
    name: { en: 'Song poster', nl: 'Liedjesposter' },
    description: { en: 'Your song as a player: title, artist, the lyrics that matter and a little wave.', nl: 'Jullie lied als speler: titel, artiest, de woorden die tellen en een golfje.' },
    component: lazy(() => import('./song/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'chess',
    appId: 'chess',
    collection: 'personal',
    name: { en: 'Chess game', nl: 'Schaakpartij' },
    description: { en: 'A famous game or your own, every move drawn as a line on the board.', nl: 'Een beroemde partij of de jouwe, elke zet getekend als lijn op het bord.' },
    component: lazy(() => import('./chess/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'activity-year',
    appId: 'activity-year',
    collection: 'personal',
    name: { en: 'Year in sport', nl: 'Sportjaar' },
    description: { en: 'A year of runs or rides from your GPX files, every route side by side.', nl: 'Een jaar lopen of fietsen uit je GPX-bestanden, elke route naast elkaar.' },
    component: lazy(() => import('./activity-year/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'fingerprint',
    appId: 'fingerprint',
    collection: 'personal',
    name: { en: 'Fingerprint', nl: 'Vingerafdruk' },
    description: { en: 'A fingerprint as ridge-line art: your own scan, or one grown from a name.', nl: 'Een vingerafdruk als lijnkunst: je eigen scan, of een die uit een naam groeit.' },
    component: lazy(() => import('./fingerprint/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'coordinates',
    appId: 'coordinates',
    collection: 'type',
    name: { en: 'Coordinates', nl: 'Coördinaten' },
    description: { en: 'The latitude and longitude of your place, set big, with its name and date.', nl: 'De breedte- en lengtegraad van jouw plek, groot gezet, met naam en datum.' },
    component: lazy(() => import('./coordinates/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'element-name',
    appId: 'element-name',
    collection: 'type',
    name: { en: 'Elements name', nl: 'Elementennaam' },
    description: { en: 'Your name spelled with tiles from the periodic table.', nl: 'Je naam gespeld met tegels uit het periodiek systeem.' },
    component: lazy(() => import('./element-name/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'word-art',
    appId: 'word-art',
    collection: 'type',
    name: { en: 'Word art', nl: 'Woordkunst' },
    description: { en: 'Your story or your words as a cloud or a block of text, shaped like a heart, your initials or a place.', nl: 'Jullie verhaal of woorden als wolk of tekstblok, in de vorm van een hart, jullie initialen of een plek.' },
    component: lazy(() => import('./word-art/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'code-name',
    appId: 'code-name',
    collection: 'type',
    name: { en: 'Morse, braille & binary', nl: 'Morse, braille & binair' },
    description: { en: 'A name spelled in dots and dashes, braille cells or ones and zeros.', nl: 'Een naam gespeld in punten en strepen, braillecellen of enen en nullen.' },
    component: lazy(() => import('./code-name/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'city-type',
    appId: 'city-type',
    collection: 'type',
    name: { en: 'Neighbourhoods', nl: 'Wijken' },
    description: { en: 'Your city in the names of its neighbourhoods: where they lie, as a list, or stacked big.', nl: 'Je stad in de namen van haar wijken: waar ze liggen, als lijst of groot gestapeld.' },
    component: lazy(() => import('./city-type/Studio').then((m) => ({ default: m.Studio }))),
  },
]

export const posterType = (id: string) => POSTER_TYPES.find((p) => p.id === id)
