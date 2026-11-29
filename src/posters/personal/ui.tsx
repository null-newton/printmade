import type { ReactNode } from 'react'
import { useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { FONTS } from '../star-map/render'
import { PaperSelect, ThemeGrid } from '../shared/PosterStudio'
import { ART_THEMES, type ArtPalette } from './art'

const STR = {
  en: {
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format',
    colors: 'Custom colours', resetColors: 'Reset to theme',
    textTitle: 'The words', title: 'Title', subtitle: 'Dedication',
    layout: 'Layout', poster: 'With text', artOnly: 'Artwork only', frame: 'Fine border around the design',
    keys: { bg: 'Paper', ink: 'Ink', accent: 'Accent', accent2: 'Second', soft: 'Soft', text: 'Text' },
  },
  nl: {
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat',
    colors: 'Eigen kleuren', resetColors: 'Terug naar thema',
    textTitle: 'De woorden', title: 'Titel', subtitle: 'Opdracht',
    layout: 'Opmaak', poster: 'Met tekst', artOnly: 'Alleen het werk', frame: 'Fijne rand rond het ontwerp',
    keys: { bg: 'Papier', ink: 'Inkt', accent: 'Accent', accent2: 'Tweede', soft: 'Zacht', text: 'Tekst' },
  },
}

interface StyleConfig { theme: string; font: string; paper: string; colors: Partial<ArtPalette> }

/** Theme swatches, typeface, paper size and custom colours, shared by the personal posters. */
export function StyleStep<C extends StyleConfig>({ config, setConfig, palette, drawThumb, colorKeys, children }: {
  config: C
  setConfig: (updater: (c: C) => C) => void
  palette: ArtPalette
  drawThumb: ((themeId: string, canvas: HTMLCanvasElement, w: number, h: number) => void) | null
  /** which palette colours this poster uses */
  colorKeys: (keyof ArtPalette)[]
  children?: ReactNode
}) {
  const t = useT(STR)
  return <>
    <Section>
      <h2 className="font-display text-3xl leading-none">{t.styleTitle}</h2>
      <div>
        <span className="eyebrow">{t.theme}</span>
        <ThemeGrid themes={Object.fromEntries(Object.entries(ART_THEMES).map(([id, th]) => [id, { name: th.name, bg: th.palette.bg }]))} value={config.theme} paper={config.paper}
          onPick={(id) => setConfig((c) => ({ ...c, theme: id, font: ART_THEMES[id].font, colors: {} }))} drawThumb={drawThumb} />
      </div>
      <Field label={t.font}>
        <select value={config.font} onChange={(e) => { const v = e.target.value; setConfig((c) => ({ ...c, font: v })) }} className="field">
          {Object.entries(FONTS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
        </select>
      </Field>
      <Field label={t.format}><PaperSelect value={config.paper} onChange={(v) => setConfig((c) => ({ ...c, paper: v }))} /></Field>
      {children}
    </Section>
    <Section title={t.colors}>
      <div className="grid grid-cols-5 gap-2">
        {colorKeys.map((key) => (
          <label key={key} className="flex cursor-pointer flex-col items-center gap-1.5 text-[11px] text-muted">
            <span className="relative block size-11 overflow-hidden rounded-full ring-1 ring-line" style={{ background: palette[key] }}>
              <input type="color" value={palette[key]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                onChange={(e) => { const v = e.target.value; setConfig((c) => ({ ...c, colors: { ...c.colors, [key]: v } })) }} />
            </span>
            {t.keys[key]}
          </label>
        ))}
      </div>
      {Object.keys(config.colors).length > 0 && <button type="button" onClick={() => setConfig((c) => ({ ...c, colors: {} }))} className="text-xs font-medium text-brass hover:text-ink">{t.resetColors}</button>}
    </Section>
  </>
}

interface TextConfig { titleText: string | null; subtitle: string; layout: 'poster' | 'art'; frame: boolean }

/** Title (following `autoTitle` until edited), dedication, the poster's own lines, layout and frame. */
export function TextStep<C extends TextConfig>({ config, setConfig, lead, autoTitle, subtitlePh, children }: {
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
      <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => setConfig((c) => ({ ...c, layout: v }))} options={[['poster', t.poster], ['art', t.artOnly]]} /></Field>
      <Switch checked={config.frame} onChange={(v) => setConfig((c) => ({ ...c, frame: v }))}>{t.frame}</Switch>
    </Section>
  )
}
