import { useCallback, useMemo, useRef, useState } from 'react'
import { FileUp, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { breakRidges, growField, readScan, scanField, trace, type Pattern, type Scan } from './print'
import { renderFinger, type FingerOptions, type PrintShape } from './render'

const APP_ID = 'fingerprint'

const STR = {
  en: {
    steps: { print: 'Print', text: 'Words', style: 'Style', ridges: 'Ridges' },
    loading: 'Dusting for prints…',
    printTitle: 'The fingerprint', printLead: 'Grow a print from a name: the same name always gives the same print. Or add a photo or scan of a real one (an ink print on white paper works best); only a small traced copy is kept.',
    count: 'Prints', one: 'One', two: 'Two, as a heart',
    name: 'Name', nameB: 'Second name', pattern: 'Pattern', whorl: 'Whorl', loop: 'Loop', arch: 'Arch',
    upload: 'Use a photo or scan', uploadB: 'Photo for the second print', reading: 'Tracing the ridges…', badFile: 'That image could not be read.', remove: 'Grow it instead',
    textLead: 'The title follows the names until you change it. An emptied field is left off the design.',
    subtitlePh: 'Two hearts, one story', line: 'Detail line', linePh: 'e.g. Married 6 September 2025',
    ridgesTitle: 'The ridges', look: 'Drawn as', lines: 'Lines', filled: 'Filled',
    density: 'Ridges', weight: 'Line weight', thickness: 'Ridge width', breaks: 'Breaks in the ridges', oval: 'Fingertip outline',
    footer: (n: number) => `${n} ridge lines`,
  },
  nl: {
    steps: { print: 'Afdruk', text: 'Woorden', style: 'Stijl', ridges: 'Lijnen' },
    loading: 'Sporen zoeken…',
    printTitle: 'De vingerafdruk', printLead: 'Laat een afdruk groeien uit een naam: dezelfde naam geeft altijd dezelfde afdruk. Of voeg een foto of scan van een echte toe (een inktafdruk op wit papier werkt het best); alleen een kleine overgetrokken kopie wordt bewaard.',
    count: 'Afdrukken', one: 'Eén', two: 'Twee, als hart',
    name: 'Naam', nameB: 'Tweede naam', pattern: 'Patroon', whorl: 'Krul', loop: 'Lus', arch: 'Boog',
    upload: 'Een foto of scan gebruiken', uploadB: 'Foto voor de tweede afdruk', reading: 'De lijnen overtrekken…', badFile: 'Die afbeelding kon niet gelezen worden.', remove: 'Laat hem groeien',
    textLead: 'De titel volgt de namen tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Twee harten, één verhaal', line: 'Detailregel', linePh: 'bv. Getrouwd op 6 september 2025',
    ridgesTitle: 'De lijnen', look: 'Getekend als', lines: 'Lijnen', filled: 'Gevuld',
    density: 'Aantal lijnen', weight: 'Lijndikte', thickness: 'Breedte van de lijnen', breaks: 'Onderbrekingen', oval: 'Vingertop als vorm',
    footer: (n: number) => `${n} lijnen`,
  },
}

export function Studio() {
  const t = useT(STR)
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    count: 'one' as 'one' | 'two', name: 'Emma', nameB: 'Noah', pattern: 'loop' as Pattern, patternB: 'whorl' as Pattern,
    scan: null as Scan | null, scanB: null as Scan | null,
    titleText: null as string | null, subtitle: '', lineText: '',
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<ArtPalette>,
    filled: false, density: 0.5, weight: 0.35, thickness: 0.5, breaks: 0.4, oval: true,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const two = config.count === 'two'
  const fieldA = useMemo(() => (config.scan ? scanField(config.scan) : growField(config.name.trim().toLowerCase() || 'printmade', config.pattern)), [config.scan, config.name, config.pattern])
  const fieldB = useMemo(() => (!two ? null : config.scanB ? scanField(config.scanB) : growField(config.nameB.trim().toLowerCase() || 'printmade two', config.patternB)), [two, config.scanB, config.nameB, config.patternB])
  // ridge spacing in field units: about 26 to 60 ridges over the finger's height
  const spacing = 2 / (26 + 34 * config.density)
  const shapeOf = useCallback((f: NonNullable<typeof fieldB>, seed: string): PrintShape => {
    const level = f.kind === 'ridge' ? 0.4 - 0.8 * config.thickness : 0.7 - 1.4 * config.thickness
    const lines = breakRidges(trace(f, { spacing, filled: config.filled, level }), seed, config.filled ? 0 : config.breaks)
    return { lines, w: f.w, h: f.h }
  }, [spacing, config.filled, config.thickness, config.breaks])
  const prints = useMemo(() => {
    const out = [shapeOf(fieldA, config.name)]
    if (fieldB) out.push(shapeOf(fieldB, config.nameB))
    return out
  }, [fieldA, fieldB, shapeOf, config.name, config.nameB])

  const autoTitle = two ? [config.name, config.nameB].filter((s) => s.trim()).join(' & ') : config.name
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const options = useMemo((): FingerOptions => ({
    prints, filled: config.filled, oval: config.oval, weight: config.weight,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle, lines: [config.lineText],
  }), [prints, config, theme, autoTitle])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderFinger(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderFinger(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const fileA = useRef<HTMLInputElement>(null), fileB = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState(false)
  const load = async (file: File | undefined, which: 'scan' | 'scanB') => {
    if (!file) return
    setReading(true); setProblem(false)
    try { const s = await readScan(file); setConfig((c) => ({ ...c, [which]: s })) }
    catch { setProblem(true) } finally { setReading(false) }
  }

  const printBlock = (which: 'a' | 'b') => {
    const scan = which === 'a' ? config.scan : config.scanB
    const nameKey = which === 'a' ? 'name' : 'nameB'
    const patternKey = which === 'a' ? 'pattern' : 'patternB'
    const ref = which === 'a' ? fileA : fileB
    return (
      <div className="space-y-3 rounded-xl border border-line bg-white p-4">
        <Field label={which === 'a' ? t.name : t.nameB}><input value={config[nameKey]} onChange={(e) => set(nameKey, e.target.value)} maxLength={40} className="field font-display text-lg" /></Field>
        {scan ? (
          <button type="button" onClick={() => set(which === 'a' ? 'scan' : 'scanB', null)} className="inline-flex items-center gap-1 text-xs font-medium text-brass hover:text-ink"><X className="size-3.5" />{t.remove}</button>
        ) : <>
          <Field label={t.pattern}><Segmented value={config[patternKey]} onChange={(v) => set(patternKey, v)} options={[['whorl', t.whorl], ['loop', t.loop], ['arch', t.arch]]} /></Field>
          <input ref={ref} type="file" accept="image/*" className="sr-only" onChange={(e) => { void load(e.target.files?.[0], which === 'a' ? 'scan' : 'scanB'); e.target.value = '' }} />
          <button type="button" disabled={reading} onClick={() => ref.current?.click()} className="btn-ghost w-full"><FileUp className="size-4" />{which === 'a' ? t.upload : t.uploadB}</button>
        </>}
      </div>
    )
  }

  const steps = [
    {
      id: 'print', label: t.steps.print, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.printTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.printLead}</p>
          </div>
          <Field label={t.count}><Segmented value={config.count} onChange={(v) => setConfig((c) => ({ ...c, count: v, titleText: null }))} options={[['one', t.one], ['two', t.two]]} /></Field>
          {printBlock('a')}
          {two && printBlock('b')}
          {reading && <p className="animate-pulse text-sm text-muted">{t.reading}</p>}
          {problem && <p className="text-sm text-rose-700">{t.badFile}</p>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={two ? ['bg', 'ink', 'accent', 'text'] : ['bg', 'ink', 'text']} />,
    },
    {
      id: 'ridges', label: t.steps.ridges, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.ridgesTitle}</h2>
          <Field label={t.look}><Segmented value={config.filled ? 'filled' : 'lines'} onChange={(v) => set('filled', v === 'filled')} options={[['lines', t.lines], ['filled', t.filled]]} /></Field>
          {!(config.scan && (!two || config.scanB)) && <Slider label={t.density} value={config.density} min={0} max={1} step={0.01} onChange={(v) => set('density', v)} format={(v) => `${Math.round(26 + 34 * v)}`} />}
          {config.filled || config.scan || config.scanB
            ? <Slider label={t.thickness} value={config.thickness} min={0.1} max={0.9} step={0.01} onChange={(v) => set('thickness', v)} format={(v) => `${Math.round(v * 100)}%`} />
            : null}
          {!config.filled && <>
            <Slider label={t.weight} value={config.weight} min={0} max={1} step={0.01} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label={t.breaks} value={config.breaks} min={0} max={1} step={0.01} onChange={(v) => set('breaks', v)} format={(v) => `${Math.round(v * 100)}%`} />
          </>}
          <div className="rounded-xl border border-line bg-white px-4"><Switch checked={config.oval} onChange={(v) => set('oval', v)}>{t.oval}</Switch></div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['count', 'name', 'nameB', 'pattern', 'patternB', 'scan', 'scanB', 'titleText', 'subtitle', 'lineText']}
      fileName={`fingerprint-${slug(options.title, 'print')}`} pdfTitle={options.title || 'Fingerprint'}
      footer={t.footer(prints.reduce((s, p) => s + p.lines.length, 0))} />
  )
}
