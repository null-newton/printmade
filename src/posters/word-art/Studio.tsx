import { useCallback, useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { boundaryAt, type BoundaryLevel } from '../../lib/location'
import { rgba } from '../star-map/render'
import { allTimeZones } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { Lru } from '../map/geo'
import { useLoaded } from '../map/hooks'
import { ART_THEMES, artLayout, begin, finishPoster, fontOf, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { layoutWords, shapeGeom, textShapePlacement, traceShape, type Geom, type ShapeId, type WordLayout } from './layout'

const APP_ID = 'word-art'

const STR = {
  en: {
    steps: { words: 'Words', shape: 'Shape', text: 'Title', style: 'Style', type: 'Type' },
    loading: 'Arranging the words…', loadingPlace: 'Tracing the outline…', placeError: 'No outline found for this place. Try another level.',
    wordsTitle: 'Your words', wordsLead: 'Paste your story, your vows, a letter, or just a list of the words that matter. A cloud sizes each word by how often it comes up; a story is set line by line through the shape.',
    mode: 'Set as', cloud: 'Word cloud', story: 'Story', text: 'Text', keys: 'Words to stand out', keysPh: 'e.g. love, home, Pepper', keysHint: 'Separated by commas. They come first, biggest, in the accent colour.',
    shapeTitle: 'The shape', shapeLead: 'A heart, a star, your initials or a number, or the outline of the city, region or country that is part of your story.',
    shapes: { heart: 'Heart', circle: 'Circle', star: 'Star', house: 'House', letters: 'Letters', place: 'A place' } as Record<ShapeId, string>,
    letters: 'Letters or number', lettersPh: 'e.g. A&B or 25', level: 'Outline of the', levels: { city: 'City', region: 'Region', country: 'Country' } as Record<BoundaryLevel, string>,
    backdrop: 'Behind the words', none: 'Nothing', outline: 'Outline', soft: 'Soft fill',
    textLead: 'An emptied field is left off the design.', autoTitle: 'Our story', subtitlePh: 'Since 18 June 2016',
    typeTitle: 'The type', size: 'Word size', vertical: 'Some words upright', colour: 'Colours', mixed: 'Mixed', mono: 'One colour',
    repeat: 'Repeat the story to fill the shape', repeatHint: 'Off: the text size is chosen so your story fills the shape exactly once.',
    footer: (n: number) => `${n} words`,
  },
  nl: {
    steps: { words: 'Woorden', shape: 'Vorm', text: 'Titel', style: 'Stijl', type: 'Letters' },
    loading: 'De woorden schikken…', loadingPlace: 'De omtrek natekenen…', placeError: 'Geen omtrek gevonden voor deze plek. Probeer een ander niveau.',
    wordsTitle: 'Jullie woorden', wordsLead: 'Plak jullie verhaal, de trouwgeloften, een brief of gewoon de woorden die tellen. Een wolk maakt elk woord groter naarmate het vaker voorkomt; een verhaal loopt regel na regel door de vorm.',
    mode: 'Zetten als', cloud: 'Woordwolk', story: 'Verhaal', text: 'Tekst', keys: 'Woorden die opvallen', keysPh: 'bv. liefde, thuis, Pepper', keysHint: 'Gescheiden door komma\'s. Ze komen eerst, het grootst, in de accentkleur.',
    shapeTitle: 'De vorm', shapeLead: 'Een hart, een ster, jullie initialen of een getal, of de omtrek van de stad, de regio of het land uit jullie verhaal.',
    shapes: { heart: 'Hart', circle: 'Cirkel', star: 'Ster', house: 'Huis', letters: 'Letters', place: 'Een plek' } as Record<ShapeId, string>,
    letters: 'Letters of getal', lettersPh: 'bv. A&B of 25', level: 'Omtrek van de/het', levels: { city: 'Stad', region: 'Regio', country: 'Land' } as Record<BoundaryLevel, string>,
    backdrop: 'Achter de woorden', none: 'Niets', outline: 'Omtrek', soft: 'Zachte vulling',
    textLead: 'Een leeggemaakt veld komt niet in het ontwerp.', autoTitle: 'Ons verhaal', subtitlePh: 'Sinds 18 juni 2016',
    typeTitle: 'De letters', size: 'Grootte van de woorden', vertical: 'Sommige woorden rechtop', colour: 'Kleuren', mixed: 'Gemengd', mono: 'Eén kleur',
    repeat: 'Verhaal herhalen tot de vorm vol is', repeatHint: 'Uit: de lettergrootte wordt zo gekozen dat jullie verhaal de vorm precies één keer vult.',
    footer: (n: number) => `${n} woorden`,
  },
}

const SAMPLE = `Ghent, June 2016. A rainy Saturday, a borrowed umbrella and a coffee that lasted four hours. Bikes along the canals, Sunday markets, the first apartment with the crooked window and the noisy neighbours. Paris, Lisbon, the night train to Vienna, the night train back. A dog called Pepper. Burnt pancakes, slow dances in the kitchen, a garden full of tomatoes. Laughing, always laughing. Love, adventure, family, friends, home. Home is wherever you are. Love, always.`

type Backdrop = 'none' | 'outline' | 'soft'

interface WordArtOptions {
  geom: Geom | null; mode: 'cloud' | 'story'; text: string; keys: string[]
  scale: number; vertical: boolean; repeat: boolean; mono: boolean; backdrop: Backdrop
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
  /** fonts loaded: layouts measured before that are not kept */
  ready: boolean
}

const layouts = new Lru<string, WordLayout>(10)
const geomKey = (g: Geom) => g.kind === 'text' ? `t:${g.font}:${g.text}` : `p:${g.rings.length}:${g.w.toFixed(4)}:${g.h.toFixed(4)}:${g.rings[0]?.length}`

function renderWordArt(canvas: HTMLCanvasElement, width: number, height: number, o: WordArtOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const font = fontOf(o.font)
  if (o.geom) {
    const boxH = Math.round((1000 * L.h) / L.w)
    const input = { geom: o.geom, boxH, mode: o.mode, text: o.text, keys: o.keys, font: font.title, weight: font.titleWeight, upper: font.upper, scale: o.scale, vertical: o.vertical, repeat: o.repeat, seed: o.text }
    const key = [geomKey(o.geom), boxH, o.mode, o.text, o.keys.join(','), font.title, font.titleWeight, o.scale, o.vertical, o.repeat].join('|')
    let lay = layouts.get(key)
    if (!lay) { lay = layoutWords(input); if (o.ready) layouts.set(key, lay) }

    const k = L.w / 1000
    ctx.save()
    ctx.translate(L.x, L.y)
    ctx.scale(k, k)
    if (o.backdrop !== 'none') {
      const g = o.geom
      if (g.kind === 'poly') {
        traceShape(ctx, g, lay.fit)
        if (o.backdrop === 'soft') { ctx.fillStyle = rgba(pal.soft, 0.55); ctx.fill('evenodd') } else { ctx.strokeStyle = rgba(pal.ink, 0.35); ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.stroke() }
      } else {
        const t = textShapePlacement(g, lay.fit)
        ctx.font = t.font
        ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'
        if (o.backdrop === 'soft') { ctx.fillStyle = rgba(pal.soft, 0.55); ctx.fillText(g.text, t.x, t.y) } else { ctx.strokeStyle = rgba(pal.ink, 0.35); ctx.lineWidth = 1.4; ctx.strokeText(g.text, t.x, t.y) }
      }
    }
    const tones = o.mono ? [pal.ink, pal.accent, rgba(pal.ink, 0.55), pal.ink] : [pal.ink, pal.accent, pal.accent2, rgba(pal.ink, 0.62)]
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    let last = ''
    for (const w of lay.words) {
      const f = `${font.titleWeight} ${w.size}px ${font.title}`
      if (f !== last) { ctx.font = f; last = f }
      ctx.fillStyle = tones[w.tone]
      if (w.vertical) {
        ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(-Math.PI / 2); ctx.fillText(w.text, 0, 0); ctx.restore()
      } else ctx.fillText(w.text, w.x, w.y)
    }
    ctx.restore()
  }
  finishPoster(ctx, L, o, watermark)
}

export function Studio() {
  const t = useT(STR)
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    mode: 'cloud' as 'cloud' | 'story', text: SAMPLE, keys: 'love, home, Pepper',
    shape: 'heart' as ShapeId, letters: 'A&B',
    place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, tz: 'Europe/Brussels', level: 'city' as BoundaryLevel,
    backdrop: 'none' as Backdrop, scale: 1, vertical: true, repeat: true, mono: false,
    titleText: null as string | null, subtitle: '', layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'playfair', colors: {} as Partial<ArtPalette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const usePlace = config.shape === 'place'
  const boundary = useLoaded(usePlace ? `${config.lat},${config.lon},${config.level}` : null, () => boundaryAt(config.lat, config.lon, config.level), 200)
  const geomFor = useCallback((fontId: string) => {
    const f = fontOf(fontId)
    return shapeGeom(config.shape, { letters: config.letters, font: f.title, weight: f.titleWeight, place: boundary.data?.rings ?? null })
  }, [config.shape, config.letters, boundary.data])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fontsReady: re-measure letter shapes once the fonts are in
  const geom = useMemo(() => geomFor(config.font), [geomFor, config.font, fontsReady])
  const keys = useMemo(() => config.keys.split(',').map((s) => s.trim()).filter(Boolean), [config.keys])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const autoTitle = t.autoTitle

  const options = useMemo((): WordArtOptions => ({
    geom, mode: config.mode, text: config.text, keys,
    scale: config.scale, vertical: config.vertical, repeat: config.repeat, mono: config.mono, backdrop: config.backdrop,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle, lines: [usePlace && boundary.data ? boundary.data.name : ''],
    ready: fontsReady,
  }), [geom, config, keys, theme, autoTitle, usePlace, boundary.data, fontsReady])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { renderWordArt(c, w, h, options, wm) }, [options])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderWordArt(c, w, h, { ...options, geom: geomFor(th.font), palette: th.palette, font: th.font })
  }, [options, geomFor])

  const wordCount = useMemo(() => config.text.split(/\s+/).filter(Boolean).length, [config.text])
  const shapes: ShapeId[] = ['heart', 'circle', 'star', 'house', 'letters', 'place']

  const steps = [
    {
      id: 'words', label: t.steps.words, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.wordsTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.wordsLead}</p>
          </div>
          <Field label={t.mode}><Segmented value={config.mode} onChange={(v) => set('mode', v)} options={[['cloud', t.cloud], ['story', t.story]]} /></Field>
          <Field label={t.text}><textarea value={config.text} onChange={(e) => set('text', e.target.value)} rows={9} maxLength={6000} className="field leading-relaxed" /></Field>
          <Field label={t.keys} hint={t.keysHint}><input value={config.keys} onChange={(e) => set('keys', e.target.value)} placeholder={t.keysPh} maxLength={200} className="field" /></Field>
        </Section>
      ),
    },
    {
      id: 'shape', label: t.steps.shape, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.shapeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.shapeLead}</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {shapes.map((s) => (
              <button key={s} type="button" onClick={() => set('shape', s)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${config.shape === s ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/40'}`}>
                {t.shapes[s]}
              </button>
            ))}
          </div>
          {config.shape === 'letters' && (
            <Field label={t.letters}><input value={config.letters} onChange={(e) => set('letters', e.target.value)} placeholder={t.lettersPh} maxLength={6} className="field font-display text-lg" /></Field>
          )}
          {usePlace && <>
            <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p }))} />
            <Field label={t.level}><Segmented value={config.level} onChange={(v) => set('level', v)} options={(['city', 'region', 'country'] as BoundaryLevel[]).map((l) => [l, t.levels[l]])} /></Field>
            {!boundary.loading && (boundary.error || boundary.data === null) && <p className="text-sm text-rose-700">{t.placeError}</p>}
          </>}
          <Field label={t.backdrop}><Segmented value={config.backdrop} onChange={(v) => set('backdrop', v)} options={[['none', t.none], ['outline', t.outline], ['soft', t.soft]]} /></Field>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh} />
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'accent2', 'soft', 'text']} />,
    },
    {
      id: 'type', label: t.steps.type, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.typeTitle}</h2>
          {(config.mode === 'cloud' || config.repeat) && (
            <Slider label={t.size} value={config.scale} min={0.5} max={2} step={0.05} onChange={(v) => set('scale', v)} format={(v) => `${Math.round(v * 100)}%`} />
          )}
          <Field label={t.colour}><Segmented value={config.mono ? 'mono' : 'mixed'} onChange={(v) => set('mono', v === 'mono')} options={[['mixed', t.mixed], ['mono', t.mono]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            {config.mode === 'cloud' && <Switch checked={config.vertical} onChange={(v) => set('vertical', v)}>{t.vertical}</Switch>}
            {config.mode === 'story' && <Switch checked={config.repeat} onChange={(v) => set('repeat', v)}>{t.repeat}</Switch>}
          </div>
          {config.mode === 'story' && !config.repeat && <p className="-mt-2 text-xs text-muted">{t.repeatHint}</p>}
        </Section>
      ),
    },
  ]

  const status = usePlace && boundary.loading ? <><Loader2 className="size-3.5 animate-spin" />{t.loadingPlace}</> : null
  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={geom ? draw : null} loadingText={usePlace ? t.loadingPlace : t.loading} background={options.palette.bg}
      momentKeys={['mode', 'text', 'keys', 'shape', 'letters', 'place', 'lat', 'lon', 'tz', 'level', 'titleText', 'subtitle']}
      fileName={`word-art-${slug(options.title, 'words')}`} pdfTitle={options.title || 'Word art'}
      footer={t.footer(wordCount)} status={status} />
  )
}
