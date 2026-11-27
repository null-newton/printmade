import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

/**
 * Every generated poster type lives in src/posters/<id>/ and is registered
 * here. `appId` is the utility_id its settings are stored under in Supabase
 * (shared with Toolbox where the tool also exists there) and must have a row
 * in public.app_rules so logged-in users can save.
 */
export interface PosterType {
  id: string
  appId: string
  name: { en: string; nl: string }
  description: { en: string; nl: string }
  component: LazyExoticComponent<ComponentType>
}

export const POSTER_TYPES: PosterType[] = [
  {
    id: 'star-map',
    appId: 'star-map',
    name: { en: 'Star map', nl: 'Sterrenkaart' },
    description: { en: 'The night sky for any place and moment.', nl: 'De sterrenhemel voor elke plek en elk moment.' },
    component: lazy(() => import('./star-map/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'moon-calendar',
    appId: 'moon-calendar',
    name: { en: 'Moon calendar', nl: 'Maankalender' },
    description: { en: 'Every phase of the moon for a year or a month, with your date circled.', nl: 'Elke maanfase van een jaar of een maand, met jouw datum omcirkeld.' },
    component: lazy(() => import('./moon-calendar/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'solar-system',
    appId: 'solar-system',
    name: { en: 'Planet alignment', nl: 'Planetenstand' },
    description: { en: 'The solar system from above, every planet where it stood on your date.', nl: 'Het zonnestelsel van bovenaf, elke planeet waar ze stond op jouw datum.' },
    component: lazy(() => import('./solar-system/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'daylight',
    appId: 'daylight',
    name: { en: 'Daylight year', nl: 'Daglichtjaar' },
    description: { en: 'Every sunrise and sunset of a year, for one place.', nl: 'Elke zonsopkomst en zonsondergang van een jaar, voor één plek.' },
    component: lazy(() => import('./daylight/Studio').then((m) => ({ default: m.Studio }))),
  },
  {
    id: 'sky-event',
    appId: 'sky-event',
    name: { en: 'Sky event', nl: 'Hemelgebeurtenis' },
    description: { en: 'An eclipse or meteor shower, drawn on the sky as seen from your place.', nl: 'Een verduistering of meteorenregen, getekend op de hemel zoals jij hem zag.' },
    component: lazy(() => import('./sky-event/Studio').then((m) => ({ default: m.Studio }))),
  },
]

export const posterType = (id: string) => POSTER_TYPES.find((p) => p.id === id)
