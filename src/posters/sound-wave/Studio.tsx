import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FileUp, Mic, Square, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Slider, Switch } from '../../components/controls'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { demoWave, fmtTime, readAudio, resample, type Wave } from './audio'
import { renderWave, type Style, type WaveOptions } from './render'

const APP_ID = 'sound-wave'
const MAX_RECORD_S = 300
const STYLES: Style[] = ['bars', 'smooth', 'dots', 'circle', 'mirror', 'line', 'gradient', 'ridges', 'sunburst', 'spiral']

const STR = {
  en: {
    steps: { sound: 'Sound', text: 'Words', style: 'Style', wave: 'Wave' },
    loading: 'Listening…',
    soundTitle: 'Your sound', soundLead: 'A voice note, a first word, the song from your wedding. Add an audio file or record a message right here; only its loudness is kept, not the sound itself.',
    upload: 'Choose an audio file', drop: 'or drop it here · mp3, m4a, wav, ogg', record: 'Record a voice note', stop: 'Stop', recording: 'Recording',
    micDenied: 'The microphone could not be used. Allow it in your browser, or add a file instead.',
    badFile: 'That file could not be read as audio.', reading: 'Reading the sound…', demo: 'Showing a demo voice note until you add yours.', remove: 'Remove sound', voiceNote: 'Voice note',
    clip: 'Part to show', from: 'From', to: 'To', clipLen: (s: string) => `${s} shown`,
    textLead: 'The title follows the file name until you change it. An emptied field is left off the design.',
    subtitlePh: 'The first time you said our names', line: 'Detail line', linePh: 'e.g. Recorded 12 March 2026', showLength: 'Show the length',
    waveTitle: 'The wave', style: 'Style', bars: 'Bars', smooth: 'Smooth', dots: 'Dots', circle: 'Circle',
    mirror: 'Mirror', lineStyle: 'Line', gradient: 'Gradient', ridges: 'Ridges', sunburst: 'Sunburst', spiral: 'Spiral',
    detail: 'Detail', rows: 'Number of lines', turns: 'Turns', weight: 'Line weight',
    count: 'Number of bars', gap: 'Space between bars', round: 'Rounded ends', height: 'Height',
    player: 'Player controls', progress: 'Played so far',
    defaultTitle: 'Our song', footer: (n: number) => `${n} bars`,
  },
  nl: {
    steps: { sound: 'Geluid', text: 'Woorden', style: 'Stijl', wave: 'Golf' },
    loading: 'Luisteren…',
    soundTitle: 'Jouw geluid', soundLead: 'Een spraakbericht, een eerste woordje, het lied van jullie trouw. Voeg een audiobestand toe of neem hier een bericht op; alleen het volume wordt bewaard, niet het geluid zelf.',
    upload: 'Kies een audiobestand', drop: 'of sleep het hierheen · mp3, m4a, wav, ogg', record: 'Spraakbericht opnemen', stop: 'Stop', recording: 'Opname',
    micDenied: 'De microfoon kon niet gebruikt worden. Sta hem toe in je browser, of voeg een bestand toe.',
    badFile: 'Dat bestand kon niet als audio gelezen worden.', reading: 'Geluid lezen…', demo: 'Je ziet een voorbeeldbericht tot je het jouwe toevoegt.', remove: 'Geluid verwijderen', voiceNote: 'Spraakbericht',
    clip: 'Getoond deel', from: 'Van', to: 'Tot', clipLen: (s: string) => `${s} getoond`,
    textLead: 'De titel volgt de bestandsnaam tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'De eerste keer dat je onze namen zei', line: 'Detailregel', linePh: 'bv. Opgenomen op 12 maart 2026', showLength: 'Lengte tonen',
    waveTitle: 'De golf', style: 'Stijl', bars: 'Staven', smooth: 'Vloeiend', dots: 'Stippen', circle: 'Cirkel',
    mirror: 'Spiegel', lineStyle: 'Lijn', gradient: 'Verloop', ridges: 'Heuvelrug', sunburst: 'Zonnestraal', spiral: 'Spiraal',
    detail: 'Detail', rows: 'Aantal lijnen', turns: 'Windingen', weight: 'Lijndikte',
    count: 'Aantal staven', gap: 'Ruimte tussen staven', round: 'Afgeronde uiteinden', height: 'Hoogte',
    player: 'Spelerknoppen', progress: 'Al afgespeeld',
    defaultTitle: 'Ons lied', footer: (n: number) => `${n} staven`,
  },
}

export function Studio() {
  const t = useT(STR)
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    wave: null as Wave | null, start: 0, end: 1,
    titleText: null as string | null, subtitle: '', lineText: '', showLength: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<ArtPalette>,
    style: 'bars' as Style, count: 110, gap: 0.4, round: true, height: 0.6, player: false, progress: 0.38,
    weight: 0.35, rows: 22, turns: 6,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const demo = useMemo(() => demoWave(), [])
  const wave = config.wave ?? demo
  const start = Math.min(config.start, config.end - 0.01), end = Math.max(config.end, start + 0.01)
  const length = wave.duration * (end - start)
  const samples = config.style === 'ridges' ? Math.round(config.rows) * 72
    : config.style === 'spiral' ? Math.round(config.turns) * 120
      : config.style === 'mirror' || config.style === 'gradient' ? 110
        : Math.round(config.count)
  const values = useMemo(() => resample(wave.peaks, start, end, samples), [wave, start, end, samples])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const autoTitle = wave.name || t.defaultTitle

  const options = useMemo((): WaveOptions => ({
    values, style: config.style, gap: config.gap, round: config.round, height: config.height,
    weight: config.weight, rows: config.rows, turns: config.turns,
    player: config.player, progress: config.progress, length,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [config.lineText, config.showLength ? fmtTime(length) : ''],
  }), [values, config, length, theme, autoTitle])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderWave(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderWave(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  // ---- adding a sound
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [problem, setProblem] = useState<'file' | 'mic' | null>(null)
  const [reading, setReading] = useState(false)
  const accept = (w: Wave) => setConfig((c) => ({ ...c, wave: w, start: 0, end: 1, titleText: null }))
  const load = async (file: File | undefined) => {
    if (!file) return
    setReading(true); setProblem(null)
    try { accept(await readAudio(await file.arrayBuffer(), file.name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').trim())) }
    catch { setProblem('file') } finally { setReading(false) }
  }

  const recorder = useRef<MediaRecorder | null>(null)
  const [recSince, setRecSince] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (recSince === null) return
    const id = setInterval(() => {
      setNow(Date.now())
      if (Date.now() - recSince > MAX_RECORD_S * 1000) recorder.current?.stop()
    }, 250)
    return () => clearInterval(id)
  }, [recSince])
  useEffect(() => () => recorder.current?.stop(), [])
  const record = async () => {
    setProblem(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      const chunks: Blob[] = []
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop())
        recorder.current = null
        setRecSince(null)
        setReading(true)
        try { accept(await readAudio(await new Blob(chunks, { type: mr.mimeType }).arrayBuffer(), t.voiceNote)) }
        catch { setProblem('file') } finally { setReading(false) }
      }
      recorder.current = mr
      mr.start()
      setRecSince(Date.now()); setNow(Date.now())
    } catch { setProblem('mic') }
  }

  const st = config.style
  const gapped = st === 'bars' || st === 'dots' || st === 'circle' || st === 'sunburst'
  const counted = gapped || st === 'line'
  const rounded = st === 'bars' || st === 'dots' || st === 'circle'
  const stroked = st === 'mirror' || st === 'line' || st === 'ridges'

  const steps = [
    {
      id: 'sound', label: t.steps.sound, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.soundTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.soundLead}</p>
          </div>
          <div onDragOver={(e) => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void load(e.dataTransfer.files[0]) }}
            className={`rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${dragging ? 'border-ink bg-paper' : 'border-line bg-white'}`}>
            <input ref={fileRef} type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.opus,.webm" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
            <button type="button" disabled={reading || recSince !== null} onClick={() => fileRef.current?.click()} className="btn-ink"><FileUp className="size-4" />{t.upload}</button>
            <p className="mt-2 text-xs text-muted">{t.drop}</p>
          </div>
          {recSince === null
            ? <button type="button" disabled={reading} onClick={() => void record()} className="btn-ghost w-full"><Mic className="size-4" />{t.record}</button>
            : <button type="button" onClick={() => recorder.current?.stop()} className="btn-ghost w-full border-rose-300 text-rose-700">
                <span className="size-2 animate-pulse rounded-full bg-rose-600" />{t.recording} {fmtTime((now - recSince) / 1000)}<Square className="ml-1 size-3.5" />{t.stop}
              </button>}
          {reading && <p className="animate-pulse text-sm text-muted">{t.reading}</p>}
          {problem && <p className="text-sm text-rose-700">{problem === 'mic' ? t.micDenied : t.badFile}</p>}
          {config.wave ? (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium">{config.wave.name || t.voiceNote} <span className="font-normal tabular-nums text-muted">· {fmtTime(config.wave.duration)}</span></span>
              <button type="button" onClick={() => setConfig((c) => ({ ...c, wave: null, start: 0, end: 1 }))} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brass hover:text-ink"><X className="size-3.5" />{t.remove}</button>
            </div>
          ) : <p className="text-xs text-muted">{t.demo}</p>}
          <div className="space-y-3 rounded-xl border border-line bg-white p-4">
            <span className="flex items-baseline justify-between"><span className="eyebrow">{t.clip}</span><span className="text-xs tabular-nums text-muted">{t.clipLen(fmtTime(length))}</span></span>
            <Slider label={t.from} value={start} min={0} max={0.99} step={0.001} onChange={(v) => setConfig((c) => ({ ...c, start: v, end: Math.max(c.end, v + 0.01) }))} format={(v) => fmtTime(v * wave.duration)} />
            <Slider label={t.to} value={end} min={0.01} max={1} step={0.001} onChange={(v) => setConfig((c) => ({ ...c, end: v, start: Math.min(c.start, v - 0.01) }))} format={(v) => fmtTime(v * wave.duration)} />
          </div>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
          <Switch checked={config.showLength} onChange={(v) => set('showLength', v)}>{t.showLength}</Switch>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'soft', 'accent', 'text']} />,
    },
    {
      id: 'wave', label: t.steps.wave, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.waveTitle}</h2>
          <Field label={t.style}>
            <div className="grid grid-cols-5 gap-1 rounded-2xl border border-line bg-white p-1">
              {STYLES.map((v) => (
                <button key={v} type="button" onClick={() => set('style', v)}
                  className={`rounded-full px-1 py-1.5 text-xs font-semibold transition ${config.style === v ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
                  {v === 'line' ? t.lineStyle : t[v]}
                </button>
              ))}
            </div>
          </Field>
          {counted && <Slider label={st === 'line' ? t.detail : t.count} value={config.count} min={24} max={st === 'dots' ? 120 : 320} step={1} onChange={(v) => set('count', v)} />}
          {st === 'ridges' && <Slider label={t.rows} value={config.rows} min={6} max={60} step={1} onChange={(v) => set('rows', v)} />}
          {st === 'spiral' && <Slider label={t.turns} value={config.turns} min={2} max={14} step={1} onChange={(v) => set('turns', v)} />}
          {gapped && <Slider label={t.gap} value={config.gap} min={0} max={0.8} step={0.01} onChange={(v) => set('gap', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          {stroked && <Slider label={t.weight} value={config.weight} min={0} max={1} step={0.01} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          <Slider label={t.height} value={config.height} min={0} max={1} step={0.01} onChange={(v) => set('height', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            {rounded && <Switch checked={config.round} onChange={(v) => set('round', v)}>{t.round}</Switch>}
            <Switch checked={config.player} onChange={(v) => set('player', v)}>{t.player}</Switch>
          </div>
          {config.player && <Slider label={t.progress} value={config.progress} min={0} max={1} step={0.005} onChange={(v) => set('progress', v)} format={(v) => fmtTime(v * length)} />}
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['wave', 'start', 'end', 'titleText', 'subtitle', 'lineText', 'showLength']}
      fileName={`sound-wave-${slug(options.title, 'sound')}`} pdfTitle={options.title || 'Sound wave'}
      footer={gapped ? t.footer(values.length) : null} />
  )
}
