import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export type CollectionId = 'sky' | 'map' | 'personal'

/** Poster types are grouped into collections; the header shows one switcher per collection. */
export const COLLECTIONS: { id: CollectionId; name: { en: string; nl: string } }[] = [
  { id: 'sky', name: { en: 'Sky', nl: 'Hemel' } },
  { id: 'map', name: { en: 'Maps', nl: 'Kaarten' } },
  { id: 'personal', name: { en: 'Personal', nl: 'Persoonlijk' } },
]

/**
 * Every generated poster type lives in src/posters/<id>/ and is registered
 * here. `appId` is the utility_id its settings are stored under in Supabase
 * (shared with Toolbox where the tool also exists there) and must have a row
 * in public.app_rules so logged-in users can save.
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
]

export const posterType = (id: string) => POSTER_TYPES.find((p) => p.id === id)
