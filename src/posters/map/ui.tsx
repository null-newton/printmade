import type { ReactNode } from 'react'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { FONTS } from '../star-map/render'
import { PaperSelect, ThemeGrid } from '../shared/PosterStudio'
import { MAP_THEMES, type MapPalette, type Shape } from './render'

// Steps shared by the newer map posters (peaks, depth, places, flight, race, ski).

const STR = {
  en: {
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format', shape: 'Map shape', rect: 'Rectangle', circle: 'Circle', full: 'Edge to edge', border: 'Line around the map',
    colors: 'Custom colours', resetColors: 'Reset to theme',
    keys: { bg: 'Paper', land: 'Land', water: 'Water', green: 'Green', road: 'Lines', minor: 'Fine lines', rail: 'Rail', building: 'Buildings', text: 'Text', accent: 'Accent', contour: 'Contours', contourMajor: 'Every 5th' } as Record<keyof MapPalette, string>,
    textTitle: 'The words', title: 'Title', subtitle: 'Dedication',
    layout: 'Layout', poster: 'With text', mapOnly: 'Map only', frame: 'Fine border around the design',
  },
  nl: {
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat', shape: 'Vorm van de kaart', rect: 'Rechthoek', circle: 'Cirkel', full: 'Tot de rand', border: 'Lijn rond de kaart',
    colors: 'Eigen kleuren', resetColors: 'Terug naar thema',
    keys: { bg: 'Papier', land: 'Land', water: 'Water', green: 'Groen', road: 'Lijnen', minor: 'Fijne lijnen', rail: 'Spoor', building: 'Gebouwen', text: 'Tekst', accent: 'Accent', contour: 'Hoogtelijnen', contourMajor: 'Elke 5de' } as Record<keyof MapPalette, string>,
    textTitle: 'De woorden', title: 'Titel', subtitle: 'Opdracht',
    layout: 'Opmaak', poster: 'Met tekst', mapOnly: 'Alleen kaart', frame: 'Fijne rand rond het ontwerp',
  },
}

export interface MapStyleConfig { theme: string; font: string; paper: string; colors: Partial<MapPalette>; shape: Shape; border: boolean }

const THEME_SWATCHES = Object.fromEntries(Object.entries(MAP_THEMES).map(([id, th]) => [id, { name: th.name, bg: th.palette.bg }]))

/** Theme, typeface, paper, map shape and custom colours. Picking the paper colour also sets the land when they were the same. */
export function MapStyleStep<C extends MapStyleConfig>({ config, setConfig, palette, drawThumb, colorKeys, shapes = true, children }: {
  config: C
  setConfig: (updater: (c: C) => C) => void
  palette: MapPalette
  drawThumb: ((themeId: string, canvas: HTMLCanvasElement, w: number, h: number) => void) | null
  colorKeys: (keyof MapPalette)[]
  shapes?: boolean
  children?: ReactNode
}) {
  const t = useT(STR)
  return <>
    <Section>
      <h2 className="font-display text-3xl leading-none">{t.styleTitle}</h2>
      <div>
        <span className="eyebrow">{t.theme}</span>
        <ThemeGrid themes={THEME_SWATCHES} value={config.theme} paper={config.paper}
          onPick={(id) => setConfig((c) => ({ ...c, theme: id, font: MAP_THEMES[id].font, colors: {} }))} drawThumb={drawThumb} />
      </div>
      <Field label={t.font}>
        <select value={config.font} onChange={(e) => { const v = e.target.value; setConfig((c) => ({ ...c, font: v })) }} className="field">
          {Object.entries(FONTS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
        </select>
      </Field>
      <Field label={t.format}><PaperSelect value={config.paper} onChange={(v) => setConfig((c) => ({ ...c, paper: v }))} /></Field>
      {shapes && <>
        <Field label={t.shape}><Segmented value={config.shape} onChange={(v) => setConfig((c) => ({ ...c, shape: v }))} options={[['rect', t.rect], ['circle', t.circle], ['full', t.full]]} /></Field>
        {config.shape !== 'full' && <Switch checked={config.border} onChange={(v) => setConfig((c) => ({ ...c, border: v }))}>{t.border}</Switch>}
      </>}
      {children}
    </Section>
    <Section title={t.colors}>
      <div className="grid grid-cols-5 gap-2">
        {colorKeys.map((key) => (
          <label key={key} className="flex cursor-pointer flex-col items-center gap-1.5 text-[11px] text-muted">
            <span className="relative block size-11 overflow-hidden rounded-full ring-1 ring-line" style={{ background: palette[key] }}>
              <input type="color" value={palette[key]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                onChange={(e) => {
                  const v = e.target.value
                  const extra: Partial<MapPalette> = key === 'bg' && palette.bg === palette.land ? { bg: v, land: v } : { [key]: v }
                  setConfig((c) => ({ ...c, colors: { ...c.colors, ...extra } }))
                }} />
            </span>
            {t.keys[key]}
          </label>
        ))}
      </div>
      {Object.keys(config.colors).length > 0 && <button type="button" onClick={() => setConfig((c) => ({ ...c, colors: {} }))} className="text-xs font-medium text-brass hover:text-ink">{t.resetColors}</button>}
    </Section>
  </>
}

interface TextConfig { titleText: string | null; subtitle: string; layout: 'poster' | 'map'; frame: boolean }

/** Title (following `autoTitle` until edited), dedication, the poster's own fields, layout and frame. */
export function MapTextStep<C extends TextConfig>({ config, setConfig, lead, autoTitle, subtitlePh, children }: {
  config: C
  setConfig: (updater: (c: C) => C) => void
  lead: string
  autoTitle: string
  subtitlePh?: string
  children?: ReactNode
}) {
  const t = useT(STR)
  return (
    <Section>
      <div>
        <h2 className="font-display text-3xl leading-none">{t.textTitle}</h2>
        <p className="mt-2 text-sm text-muted">{lead}</p>
      </div>
      <Field label={t.title}><AutoText value={config.titleText} auto={autoTitle} onChange={(v) => setConfig((c) => ({ ...c, titleText: v }))} maxLength={60} className="field font-display text-lg" /></Field>
      <Field label={t.subtitle}><input value={config.subtitle} onChange={(e) => { const v = e.target.value; setConfig((c) => ({ ...c, subtitle: v })) }} placeholder={subtitlePh} maxLength={90} className="field" /></Field>
      {children}
      <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => setConfig((c) => ({ ...c, layout: v }))} options={[['poster', t.poster], ['map', t.mapOnly]]} /></Field>
      <Switch checked={config.frame} onChange={(v) => setConfig((c) => ({ ...c, frame: v }))}>{t.frame}</Switch>
    </Section>
  )
}

/** A row of ready-made choices (famous peaks, courses, resorts…) as chips; `value` '' = none of them. */
export function PresetChips<T extends { id: string; name: string }>({ items, value, onPick, group }: {
  items: T[]; value: string; onPick: (item: T) => void; group?: (item: T) => string
}) {
  const { lang } = useLang()
  const groups = group ? [...new Set(items.map(group))] : ['']
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g}>
          {g && <span className="eyebrow">{g}</span>}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {items.filter((it) => !group || group(it) === g).map((it) => (
              <button key={it.id} type="button" onClick={() => onPick(it)} lang={lang}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${value === it.id ? 'bg-ink text-white' : 'bg-white text-ink ring-1 ring-line hover:ring-ink/50'}`}>
                {it.name}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
