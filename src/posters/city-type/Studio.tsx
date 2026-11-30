import { useCallback, useMemo, useState } from 'react'
import { Loader2, Plus, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { rgba } from '../star-map/render'
import { allTimeZones } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { mercX, mercY } from '../map/geo'
import { useLoaded } from '../map/hooks'
import { ART_THEMES, artLayout, begin, finishPoster, fontOf, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { fetchNames, type PlaceName, type Rank } from './names'

const APP_ID = 'city-type'

const STR = {
  en: {
    steps: { place: 'Place', names: 'Names', text: 'Words', style: 'Style', type: 'Type' },
    loading: 'Reading the street signs…', loadingNames: 'Finding the neighbourhoods…', namesError: 'The names could not be loaded. Try again in a moment.',
    placeTitle: 'Your city', placeLead: 'A city, a town or the village you grew up in. Its neighbourhoods, districts and the villages around it come from OpenStreetMap.',
    radius: 'Reach', km: (v: number) => `${v} km`,
    namesTitle: 'The names', namesLead: 'Leave out names that don\'t belong, or add your own: a street, a café, the nickname of your part of town.',
    found: (n: number) => `${n} names found`, none: 'No neighbourhood names here yet. Make the reach bigger, or add your own below.',
    add: 'Add a name', addPh: 'e.g. Patershol', own: 'Your own', ownHint: 'Your own names have no place on the map, so they show in the list and stacked layouts only.',
    showAll: 'Show all', showLess: 'Show fewer',
    textLead: 'Title and second line follow the place until you change them. An emptied field is left off the design.',
    typeTitle: 'The type', layout: 'Layout', map: 'Map', block: 'List', stack: 'Stacked',
    count: 'Names', size: 'Name size', caps: 'Capitals', colours: 'Colours', mixed: 'Alternating', mono: 'One colour',
    footer: (n: number) => `${n} names`,
  },
  nl: {
    steps: { place: 'Plaats', names: 'Namen', text: 'Woorden', style: 'Stijl', type: 'Letters' },
    loading: 'De straatnaambordjes lezen…', loadingNames: 'De wijken zoeken…', namesError: 'De namen konden niet geladen worden. Probeer het zo meteen opnieuw.',
    placeTitle: 'Jouw stad', placeLead: 'Een stad, een gemeente of het dorp waar je opgroeide. De wijken, deelgemeenten en dorpen eromheen komen uit OpenStreetMap.',
    radius: 'Bereik', km: (v: number) => `${v} km`,
    namesTitle: 'De namen', namesLead: 'Laat namen weg die er niet bij horen, of voeg je eigen toe: een straat, een café, de bijnaam van jullie buurt.',
    found: (n: number) => `${n} namen gevonden`, none: 'Hier zijn nog geen wijknamen. Maak het bereik groter, of voeg hieronder je eigen toe.',
    add: 'Naam toevoegen', addPh: 'bv. Patershol', own: 'Eigen namen', ownHint: 'Eigen namen hebben geen plek op de kaart; ze staan alleen in de lijst en gestapeld.',
    showAll: 'Alles tonen', showLess: 'Minder tonen',
    textLead: 'Titel en tweede regel volgen de plek tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    typeTitle: 'De letters', layout: 'Opmaak', map: 'Kaart', block: 'Lijst', stack: 'Gestapeld',
    count: 'Namen', size: 'Grootte van de namen', caps: 'Hoofdletters', colours: 'Kleuren', mixed: 'Afwisselend', mono: 'Eén kleur',
    footer: (n: number) => `${n} namen`,
  },
}

type Layout = 'map' | 'block' | 'stack'

interface Name { name: string; rank: Rank; mx?: number; my?: number }

interface CityOptions {
  names: Name[]; cx: number; cy: number; halfWm: number
  layout: Layout; count: number; scale: number; caps: boolean; mono: boolean
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

const RANK_SIZE = [1.9, 1.45, 1.1, 0.82, 0.66]

function renderCity(canvas: HTMLCanvasElement, width: number, height: number, o: CityOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const font = fontOf(o.font)
  const up = (s: string) => (o.caps ? s.toUpperCase() : s)
  const colour = (i: number, rank: Rank) => (o.mono ? (rank >= 3 ? rgba(pal.ink, 0.7) : pal.ink) : [pal.ink, pal.accent, pal.ink, pal.accent2][i % 4])
  ctx.textBaseline = 'alphabetic'

  if (o.layout === 'map') {
    // every name where it is, big districts first; a name that would overlap shrinks or is left out
    const s = L.w / 2 / o.halfWm
    const base = L.w * 0.03 * o.scale
    const boxes: [number, number, number, number][] = []
    const free = (x0: number, y0: number, x1: number, y1: number) => boxes.every(([a, b, c, d]) => x1 < a || x0 > c || y1 < b || y0 > d)
    ctx.textAlign = 'center'
    o.names.forEach((n, i) => {
      if (n.mx === undefined || n.my === undefined) return
      const x = L.cx + (n.mx - o.cx) * s, y = L.cy - (n.my - o.cy) * s
      const big = n.rank <= 1
      const text = big ? up(n.name) : n.name.toUpperCase()
      const spacing = big ? 0.02 : 0.16
      let size = base * RANK_SIZE[n.rank]
      for (let attempt = 0; attempt < (n.rank >= 3 ? 1 : 3); attempt++, size *= 0.82) {
        const family = big ? font.title : font.body
        const weight = big ? font.titleWeight : 600
        ctx.font = `${weight} ${size}px ${family}`
        const w = ctx.measureText(text).width + size * spacing * ([...text].length - 1)
        const pad = size * 0.25
        const x0 = x - w / 2 - pad, x1 = x + w / 2 + pad, y0 = y - size * 0.8 - pad, y1 = y + size * 0.25 + pad
        if (x0 < L.x || x1 > L.x + L.w || y0 < L.y || y1 > L.y + L.h || !free(x0, y0, x1, y1)) continue
        boxes.push([x0, y0, x1, y1])
        ctx.fillStyle = colour(i, n.rank)
        const chars = [...text]
        if (!spacing) ctx.fillText(text, x, y + size * 0.3)
        else {
          let cx = x - w / 2
          ctx.textAlign = 'left'
          for (const c of chars) { ctx.fillText(c, cx, y + size * 0.3); cx += ctx.measureText(c).width + size * spacing }
          ctx.textAlign = 'center'
        }
        break
      }
    })
  } else if (o.layout === 'block') {
    // all names as one justified block that fills the artwork, a small dot between them
    const names = o.names.map((n) => up(n.name))
    const lineOf = (size: number) => {
      ctx.font = `${font.titleWeight} ${size}px ${font.title}`
      const sep = size * 0.9
      const lines: { items: { text: string; w: number; i: number }[]; used: number }[] = []
      let cur: (typeof lines)[number] = { items: [], used: 0 }
      names.forEach((text, i) => {
        const w = ctx.measureText(text).width
        const add = (cur.items.length ? sep : 0) + w
        if (cur.items.length && cur.used + add > L.w) { lines.push(cur); cur = { items: [], used: 0 } }
        cur.used += (cur.items.length ? sep : 0) + w
        cur.items.push({ text, w, i })
      })
      if (cur.items.length) lines.push(cur)
      return { lines, sep, lineH: size * 1.12 }
    }
    let lo = 2, hi = L.w / 3
    for (let it = 0; it < 18; it++) {
      const mid = (lo + hi) / 2
      const r = lineOf(mid)
      if (r.lines.length * r.lineH <= L.h && r.lines.every((l) => l.items.length > 1 || l.used <= L.w)) lo = mid; else hi = mid
    }
    const size = lo * Math.min(1, o.scale)
    const { lines, sep, lineH } = lineOf(size)
    let y = L.y + (L.h - lines.length * lineH) / 2 + size * 0.85
    lines.forEach((line, li) => {
      const gaps = line.items.length - 1
      const last = li === lines.length - 1
      const extra = gaps && !last ? (L.w - line.used) / gaps : 0
      let x = L.x + (gaps && !last ? 0 : (L.w - line.used) / 2)
      ctx.textAlign = 'left'
      line.items.forEach((it, k) => {
        ctx.fillStyle = colour(it.i, 2)
        ctx.fillText(it.text, x, y)
        x += it.w
        if (k < gaps) {
          const gap = sep + extra
          ctx.fillStyle = rgba(pal.ink, 0.45)
          ctx.beginPath(); ctx.arc(x + gap / 2, y - size * 0.3, size * 0.06, 0, Math.PI * 2); ctx.fill()
          x += gap
        }
      })
      y += lineH
    })
  } else {
    // one name per line, each set as wide as the artwork, smaller when they don't all fit
    const names = o.names.slice(0, o.count).map((n) => up(n.name))
    if (names.length) {
      const family = font.title, weight = font.titleWeight
      const sizes = names.map((n) => {
        ctx.font = `${weight} 100px ${family}`
        return (100 * L.w) / Math.max(1, ctx.measureText(n).width)
      })
      const lead = 0.86
      const total = sizes.reduce((a, s) => a + s * lead, 0)
      const k = Math.min(1, L.h / total)
      const maxSize = L.h * 0.34
      let y = L.y + (L.h - sizes.reduce((a, s) => a + Math.min(maxSize, s * k) * lead, 0)) / 2
      ctx.textAlign = 'center'
      names.forEach((n, i) => {
        const s = Math.min(maxSize, sizes[i] * k)
        y += s * lead
        ctx.font = `${weight} ${s}px ${family}`
        ctx.fillStyle = colour(i, 1)
        ctx.fillText(n, L.cx, y - s * 0.1)
      })
    }
  }
  finishPoster(ctx, L, o, watermark)
}

export function Studio() {
  const t = useT(STR)
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, tz: 'Europe/Brussels', radius: 5,
    hidden: [] as string[], extra: [] as string[],
    titleText: null as string | null, subtitle: '', layout: 'poster' as 'poster' | 'art', frame: false,
    arrange: 'map' as Layout, count: 14, scale: 1, caps: true, mono: false,
    theme: 'paper', font: 'playfair', colors: {} as Partial<ArtPalette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))
  const [draft, setDraft] = useState('')
  const [all, setAll] = useState(false)

  const found = useLoaded(`${config.lat},${config.lon},${config.radius}`, () => fetchNames(config.lat, config.lon, config.radius), 500)
  const [city, rest] = useMemo(() => { const [a, ...b] = config.place.split(',').map((s) => s.trim()); return [a ?? '', b.join(', ')] as const }, [config.place])
  const hidden = useMemo(() => new Set(config.hidden), [config.hidden])
  const names = useMemo((): Name[] => {
    const own = config.extra.map((name) => ({ name, rank: 1 as Rank }))
    const fromMap = (found.data ?? []).filter((n: PlaceName) => !hidden.has(n.name) && n.name !== city)
    return config.arrange === 'map' ? fromMap : [...own, ...fromMap]
  }, [config.extra, config.arrange, found.data, hidden, city])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper

  const options = useMemo((): CityOptions => ({
    names, cx: mercX(config.lon), cy: mercY(config.lat), halfWm: (config.radius * 1000) / Math.cos((config.lat * Math.PI) / 180),
    layout: config.arrange, count: config.count, scale: config.scale, caps: config.caps, mono: config.mono,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? city, subtitle: config.subtitle, lines: [rest],
  }), [names, config, theme, city, rest])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderCity(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderCity(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const toggle = (name: string) => setConfig((c) => ({ ...c, hidden: c.hidden.includes(name) ? c.hidden.filter((n) => n !== name) : [...c.hidden, name] }))
  const addOwn = () => {
    const v = draft.trim()
    if (v && !config.extra.includes(v)) set('extra', [...config.extra, v])
    setDraft('')
  }
  const list = found.data ?? []
  const shown = all ? list : list.slice(0, 40)

  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, hidden: [] }))} />
          <Slider label={t.radius} value={config.radius} min={1} max={40} step={0.5} scale="log" onChange={(v) => set('radius', v)} format={t.km} />
        </Section>
      ),
    },
    {
      id: 'names', label: t.steps.names, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.namesTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.namesLead}</p>
          </div>
          {found.loading && !found.data && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" />{t.loadingNames}</p>}
          {found.error && <p className="text-sm text-rose-700">{t.namesError}</p>}
          {found.data && <>
            <p className="-mb-2 text-xs text-muted">{list.length ? t.found(list.length) : t.none}</p>
            <div className="flex flex-wrap gap-1.5">
              {shown.map((n) => {
                const on = !hidden.has(n.name)
                return (
                  <button key={n.name} type="button" onClick={() => toggle(n.name)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition ${on ? 'border-ink/70 bg-white text-ink' : 'border-line bg-transparent text-muted line-through'} ${n.rank <= 1 ? 'font-semibold' : ''}`}>
                    {n.name}
                  </button>
                )
              })}
            </div>
            {list.length > 40 && <button type="button" onClick={() => setAll(!all)} className="self-start text-xs font-medium text-brass hover:text-ink">{all ? t.showLess : t.showAll}</button>}
          </>}
          <Field label={t.add} hint={t.ownHint}>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addOwn() }}>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.addPh} maxLength={40} className="field min-w-0 flex-1" />
              <button type="submit" disabled={!draft.trim()} aria-label={t.add} className="btn-ink px-3.5"><Plus className="size-4" /></button>
            </form>
          </Field>
          {config.extra.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {config.extra.map((n) => (
                <span key={n} className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs text-white">
                  {n}<button type="button" aria-label="×" onClick={() => set('extra', config.extra.filter((x) => x !== n))}><X className="size-3" /></button>
                </span>
              ))}
            </div>
          )}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={city} />,
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'accent2', 'text']} />,
    },
    {
      id: 'type', label: t.steps.type, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.typeTitle}</h2>
          <Field label={t.layout}><Segmented value={config.arrange} onChange={(v) => set('arrange', v)} options={[['map', t.map], ['block', t.block], ['stack', t.stack]]} /></Field>
          {config.arrange === 'stack' && <Slider label={t.count} value={config.count} min={3} max={30} step={1} onChange={(v) => set('count', v)} />}
          {config.arrange !== 'stack' && <Slider label={t.size} value={config.scale} min={0.5} max={config.arrange === 'map' ? 2 : 1} step={0.05} onChange={(v) => set('scale', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          <Field label={t.colours}><Segmented value={config.mono ? 'mono' : 'mixed'} onChange={(v) => set('mono', v === 'mono')} options={[['mixed', t.mixed], ['mono', t.mono]]} /></Field>
          <Switch checked={config.caps} onChange={(v) => set('caps', v)}>{t.caps}</Switch>
        </Section>
      ),
    },
  ]

  const status = found.loading ? <><Loader2 className="size-3.5 animate-spin" />{t.loadingNames}</> : null
  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={found.data || config.extra.length ? draw : null} loadingText={t.loadingNames} background={options.palette.bg}
      momentKeys={['place', 'lat', 'lon', 'tz', 'radius', 'hidden', 'extra', 'titleText', 'subtitle']}
      fileName={`neighbourhoods-${slug(city, 'city')}`} pdfTitle={options.title || 'Neighbourhoods'}
      footer={t.footer(names.length)} status={status} />
  )
}
