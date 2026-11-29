import { useCallback, useMemo, useRef, useState } from 'react'
import { FileUp, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Slider, Switch } from '../../components/controls'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { parseEcgCsv, recordingWindow, synthTrace, type Recording } from './ecg'
import { renderHeart, type HeartOptions, type Style } from './render'

const APP_ID = 'heartbeat'
const STYLES: Style[] = ['line', 'heart', 'monitor', 'circle']
const PER_BEAT = 120

const STR = {
  en: {
    steps: { beat: 'Heart', text: 'Words', style: 'Style', line: 'Line' },
    loading: 'Finding a pulse…',
    beatTitle: 'The heartbeat', beatLead: 'Set a heart rate, or add a real ECG: an Apple Watch recording from your Health export (electrocardiograms/ecg_….csv) or any CSV with one value per line. Only the trace is kept.',
    bpm: 'Heart rate', beats: 'Beats shown', upload: 'Add an ECG file', drop: 'or drop it here · .csv',
    badFile: 'That file could not be read as an ECG.', remove: 'Remove ECG', demo: 'A drawn heartbeat at the rate you set.',
    window: 'Part to show', from: 'From', length: 'Length', measured: (b: number) => `${b} BPM measured`,
    textLead: 'The title is yours to write. An emptied field is left off the design.',
    subtitlePh: 'Born 14 March 2026 · 3.450 kg', line: 'Detail line', linePh: 'e.g. The first time we heard you', showBpm: 'Show the heart rate',
    lineTitle: 'The line', style: 'Style', line_: 'Line', heart: 'Heart', monitor: 'Monitor', circle: 'Circle',
    lead: 'Flat line either side', height: 'Height', weight: 'Line weight', heartMark: 'Heart in the middle',
    defaultTitle: 'Our little heartbeat', bpmLine: (b: number) => `${b} BPM`,
  },
  nl: {
    steps: { beat: 'Hart', text: 'Woorden', style: 'Stijl', line: 'Lijn' },
    loading: 'Een hartslag zoeken…',
    beatTitle: 'De hartslag', beatLead: 'Stel een hartslag in, of voeg een echt ECG toe: een Apple Watch-meting uit je Gezondheid-export (electrocardiograms/ecg_….csv) of een CSV met één waarde per regel. Alleen de lijn wordt bewaard.',
    bpm: 'Hartslag', beats: 'Getoonde slagen', upload: 'Voeg een ECG-bestand toe', drop: 'of sleep het hierheen · .csv',
    badFile: 'Dat bestand kon niet als ECG gelezen worden.', remove: 'ECG verwijderen', demo: 'Een getekende hartslag op het ritme dat je instelt.',
    window: 'Getoond deel', from: 'Van', length: 'Lengte', measured: (b: number) => `${b} slagen per minuut gemeten`,
    textLead: 'De titel schrijf je zelf. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Geboren 14 maart 2026 · 3,450 kg', line: 'Detailregel', linePh: 'bv. De eerste keer dat we je hoorden', showBpm: 'Hartslag tonen',
    lineTitle: 'De lijn', style: 'Stijl', line_: 'Lijn', heart: 'Hart', monitor: 'Monitor', circle: 'Cirkel',
    lead: 'Vlakke lijn aan beide kanten', height: 'Hoogte', weight: 'Lijndikte', heartMark: 'Hart in het midden',
    defaultTitle: 'Ons kleine hartje', bpmLine: (b: number) => `${b} BPM`,
  },
}

export function Studio() {
  const t = useT(STR)
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    bpm: 72, beats: 4, recording: null as Recording | null, start: 0, seconds: 4,
    titleText: null as string | null, subtitle: '', lineText: '', showBpm: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<ArtPalette>,
    style: 'heart' as Style, lead: 0.12, height: 0.55, weight: 0.3, heartMark: true,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const rec = config.recording
  const total = rec ? rec.samples.length / rec.rate : 0
  const seconds = rec ? Math.min(config.seconds, total) : (config.beats * 60) / config.bpm
  const start = rec ? Math.min(config.start, Math.max(0, total - seconds)) : 0
  const bpm = rec ? rec.bpm : config.bpm
  const values = useMemo(() => {
    if (rec) return recordingWindow(rec, start, seconds)
    const beats = config.style === 'circle' ? Math.max(9, config.beats) : config.beats
    return synthTrace(beats, config.bpm, PER_BEAT, 'printmade')
  }, [rec, start, seconds, config.beats, config.bpm, config.style])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper

  const options = useMemo((): HeartOptions => ({
    values, seconds: rec ? seconds : (config.beats * 60) / config.bpm, style: config.style,
    lead: config.style === 'circle' ? 0 : config.lead, height: config.height, weight: config.weight, heartMark: config.heartMark,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? t.defaultTitle, subtitle: config.subtitle,
    lines: [config.lineText, config.showBpm && bpm ? t.bpmLine(bpm) : ''],
  }), [values, rec, seconds, config, theme, t, bpm])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderHeart(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderHeart(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [problem, setProblem] = useState(false)
  const load = async (file: File | undefined) => {
    if (!file) return
    setProblem(false)
    try {
      const r = parseEcgCsv(await file.text(), file.name.replace(/\.[a-z0-9]{2,5}$/i, ''))
      setConfig((c) => ({ ...c, recording: r, start: 0, seconds: Math.min(6, r.samples.length / r.rate) }))
    } catch { setProblem(true) }
  }

  const steps = [
    {
      id: 'beat', label: t.steps.beat, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.beatTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.beatLead}</p>
          </div>
          {!rec && <>
            <Slider label={t.bpm} value={config.bpm} min={40} max={180} step={1} onChange={(v) => set('bpm', v)} format={(v) => `${v} BPM`} />
            <Slider label={t.beats} value={config.beats} min={1} max={14} step={1} onChange={(v) => set('beats', v)} />
          </>}
          <div onDragOver={(e) => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void load(e.dataTransfer.files[0]) }}
            className={`rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${dragging ? 'border-ink bg-paper' : 'border-line bg-white'}`}>
            <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-ink"><FileUp className="size-4" />{t.upload}</button>
            <p className="mt-2 text-xs text-muted">{t.drop}</p>
          </div>
          {problem && <p className="text-sm text-rose-700">{t.badFile}</p>}
          {rec ? <>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium">{rec.name} <span className="font-normal tabular-nums text-muted">· {Math.round(total)} s{rec.bpm ? ` · ${t.measured(rec.bpm)}` : ''}</span></span>
              <button type="button" onClick={() => set('recording', null)} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brass hover:text-ink"><X className="size-3.5" />{t.remove}</button>
            </div>
            <div className="space-y-3 rounded-xl border border-line bg-white p-4">
              <span className="eyebrow">{t.window}</span>
              <Slider label={t.from} value={start} min={0} max={Math.max(0, total - seconds)} step={0.05} onChange={(v) => set('start', v)} format={(v) => `${v.toFixed(1)} s`} />
              <Slider label={t.length} value={seconds} min={1} max={Math.min(30, total)} step={0.1} onChange={(v) => set('seconds', v)} format={(v) => `${v.toFixed(1)} s`} />
            </div>
          </> : <p className="text-xs text-muted">{t.demo}</p>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={t.defaultTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
          <Switch checked={config.showBpm} onChange={(v) => set('showBpm', v)}>{t.showBpm}</Switch>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'text']} />,
    },
    {
      id: 'line', label: t.steps.line, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.lineTitle}</h2>
          <Field label={t.style}>
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-white p-1">
              {STYLES.map((v) => (
                <button key={v} type="button" onClick={() => set('style', v)}
                  className={`rounded-full px-1 py-1.5 text-xs font-semibold transition ${config.style === v ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
                  {v === 'line' ? t.line_ : t[v]}
                </button>
              ))}
            </div>
          </Field>
          {config.style !== 'circle' && <Slider label={t.lead} value={config.lead} min={0} max={0.35} step={0.01} onChange={(v) => set('lead', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          <Slider label={t.height} value={config.height} min={0} max={1} step={0.01} onChange={(v) => set('height', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <Slider label={t.weight} value={config.weight} min={0} max={1} step={0.01} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
          {config.style === 'circle' && <div className="rounded-xl border border-line bg-white px-4"><Switch checked={config.heartMark} onChange={(v) => set('heartMark', v)}>{t.heartMark}</Switch></div>}
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['bpm', 'beats', 'recording', 'start', 'seconds', 'titleText', 'subtitle', 'lineText', 'showBpm']}
      fileName={`heartbeat-${slug(options.title, 'heart')}`} pdfTitle={options.title || 'Heartbeat'}
      footer={bpm ? t.bpmLine(bpm) : null} />
  )
}
