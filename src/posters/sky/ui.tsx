import type { ReactNode } from 'react'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section } from '../../components/controls'
import { FONTS, THEMES, type Palette } from '../star-map/render'
import { PaperSelect, ThemeGrid } from '../shared/PosterStudio'

/**
 * Style step for the sky posters built on the shared PosterStudio (moon on your
 * date, birth chart, analemma, tide calendar): the star-map themes, typeface,
 * paper and custom colours.
 */

const STR = {
  en: {
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format',
    colors: 'Custom colours', resetColors: 'Reset to theme',
    keys: { bg: 'Paper', sky: 'Sky', star: 'Bright', line: 'Lines', grid: 'Grid', label: 'Labels', text: 'Text', ring: 'Ring', milky: 'Accent' },
  },
  nl: {
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat',
    colors: 'Eigen kleuren', resetColors: 'Terug naar thema',
    keys: { bg: 'Papier', sky: 'Hemel', star: 'Helder', line: 'Lijnen', grid: 'Raster', label: 'Labels', text: 'Tekst', ring: 'Ring', milky: 'Accent' },
  },
}

import type { SkyStyleConfig } from './layout'


export function SkyStyleStep<C extends SkyStyleConfig>({ config, setConfig, palette, drawThumb, colorKeys, children }: {
  config: C
  setConfig: (updater: (c: C) => C) => void
  palette: Palette
  drawThumb: ((themeId: string, canvas: HTMLCanvasElement, w: number, h: number) => void) | null
  colorKeys: (keyof Palette)[]
  children?: ReactNode
}) {
  const t = useT(STR)
  return <>
    <Section>
      <h2 className="font-display text-3xl leading-none">{t.styleTitle}</h2>
      <div>
        <span className="eyebrow">{t.theme}</span>
        <ThemeGrid themes={Object.fromEntries(Object.entries(THEMES).map(([id, th]) => [id, { name: th.name, bg: th.palette.bg }]))} value={config.theme} paper={config.paper}
          onPick={(id) => setConfig((c) => ({ ...c, theme: id, font: THEMES[id].font, colors: {} }))} drawThumb={drawThumb} />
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

