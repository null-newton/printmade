import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FileUp, Mic, Square, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { rgba } from '../star-map/render'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, artLayout, begin, finishPoster, fontOf, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { demoWave, fmtTime, readAudio, resample, type Wave } from './audio'

const APP_ID = 'sound-wave'
const MAX_RECORD_S = 300

const STR = {
  en: {
    steps: { sound: 'Sound', text: 'Words', style: 'Style', wave: 'Wave' },
    loading: 'Listening…',
    soundTitle: 'Your sound', soundLead: 'A voice note, a first word, the song from your wedding. Add an audio file or record a message right here; only its loudness is kept, not the sound itself.',
    upload: 'Choose an audio file', drop: 'or drop it here · mp3, m4a, wav, ogg', record: 'Record a voice note', stop: 'Stop', recording: 'Recording',
    micDenied: 'The microphone could not be used. Allow it in your browser, or add a file instead.',
    badFile: 'That file could not be read as audio.', reading: 'Reading the sound…', demo: 'Showing a demo voice note until you add yours.', remove: 'Remove sound', voiceNote: 'Voice note',
    clip: 'Part to show', from: 'From', to: 'To', clipLen: (s: string) => `${s} shown`,
    textLead: 'The title follows the file name until you change it. An emptied field is left off the poster.',
    subtitlePh: 'The first time you said our names', line: 'Detail line', linePh: 'e.g. Recorded 12 March 2026', showLength: 'Show the length',
    waveTitle: 'The wave', style: 'Style', bars: 'Bars', smooth: 'Smooth', dots: 'Dots', circle: 'Circle',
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
    textLead: 'De titel volgt de bestandsnaam tot je hem aanpast. Een leeggemaakt veld komt niet op de poster.',
    subtitlePh: 'De eerste keer dat je onze namen zei', line: 'Detailregel', linePh: 'bv. Opgenomen op 12 maart 2026', showLength: 'Lengte tonen',
    waveTitle: 'De golf', style: 'Stijl', bars: 'Staven', smooth: 'Vloeiend', dots: 'Stippen', circle: 'Cirkel',
    count: 'Aantal staven', gap: 'Ruimte tussen staven', round: 'Afgeronde uiteinden', height: 'Hoogte',
    player: 'Spelerknoppen', progress: 'Al afgespeeld',
    defaultTitle: 'Ons lied', footer: (n: number) => `${n} staven`,
  },
}

type Style = 'bars' | 'smooth' | 'dots' | 'circle'

interface WaveOptions {
  values: number[]; style: Style; gap: number; round: boolean; height: number
  player: boolean; progress: number; length: number
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

function renderWave(canvas: HTMLCanvasElement, width: number, height: number, o: WaveOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const n = o.values.length
  const played = (f: number) => o.player && f <= o.progress
  const colorAt = (f: number) => (!o.player ? pal.ink : played(f) ? pal.ink : pal.soft)

  if (o.style === 'circle') {
    const R = Math.min(L.w, L.h) / 2
    const r0 = R * (0.62 - 0.3 * o.height)
    const cx = L.cx, cy = L.cy
    const lw = ((2 * Math.PI * r0) / n) * (1 - o.gap)
    ctx.lineWidth = Math.max(1, lw)
    ctx.lineCap = o.round ? 'round' : 'butt'
    const room = R - r0 - (o.round ? lw / 2 : 0)
    o.values.forEach((v, i) => {
      const a = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2
      const len = Math.max(lw * 0.2, v * room)
      ctx.strokeStyle = colorAt((i + 0.5) / n)
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
      ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len))
      ctx.stroke()
    })
    if (o.player) drawPlay(ctx, cx, cy, r0 * 0.42, pal)
  } else {
    const playerH = o.player ? Math.min(L.h * 0.2, L.w * 0.16) : 0
    const waveH = Math.min((L.h - playerH) * 0.9, L.w * (0.2 + 0.5 * o.height))
    const cy = L.y + (L.h - playerH) / 2 + (o.player ? playerH * 0.1 : 0)
    const step = L.w / n
    const bw = Math.max(1, step * (1 - o.gap))
    if (o.style === 'bars') {
      o.values.forEach((v, i) => {
        const x = L.x + i * step + (step - bw) / 2
        const h = Math.max(bw * (o.round ? 1 : 0.4), v * waveH)
        ctx.fillStyle = colorAt((i + 0.5) / n)
        ctx.beginPath()
        ctx.roundRect(x, cy - h / 2, bw, h, o.round ? bw / 2 : 0)
        ctx.fill()
      })
    } else if (o.style === 'dots') {
      const d = bw
      const pitch = d * (1 + o.gap * 0.8)
      const maxDots = Math.max(1, Math.floor(waveH / 2 / pitch))
      o.values.forEach((v, i) => {
        const x = L.x + (i + 0.5) * step
        const k = Math.round(v * maxDots)
        ctx.fillStyle = colorAt((i + 0.5) / n)
        for (let j = -k; j <= k; j++) {
          ctx.beginPath()
          if (o.round) ctx.arc(x, cy + j * pitch, d / 2, 0, Math.PI * 2)
          else ctx.rect(x - d / 2, cy + j * pitch - d / 2, d, d)
          ctx.fill()
        }
      })
    } else {
      // smooth: a mirrored filled envelope through the bar tops
      const pts = o.values.map((v, i) => [L.x + (i + 0.5) * step, Math.max(waveH * 0.004, (v * waveH) / 2)] as const)
      const shape = new Path2D()
      shape.moveTo(L.x, cy)
      const edge = (sign: number, list: readonly (readonly [number, number])[]) => {
        for (let i = 0; i < list.length - 1; i++) {
          const [x0, h0] = list[i], [x1, h1] = list[i + 1]
          shape.quadraticCurveTo(x0, cy + sign * h0, (x0 + x1) / 2, cy + sign * (h0 + h1) / 2)
        }
        const [xl, hl] = list[list.length - 1]
        shape.lineTo(xl, cy + sign * hl)
      }
      edge(-1, pts)
      shape.lineTo(L.x + L.w, cy)
      edge(1, [...pts].reverse())
      shape.lineTo(L.x, cy)
      shape.closePath()
      const split = L.x + L.w * (o.player ? o.progress : 1)
      ctx.save(); ctx.beginPath(); ctx.rect(L.x - 1, 0, split - L.x + 1, L.H); ctx.clip(); ctx.fillStyle = pal.ink; ctx.fill(shape); ctx.restore()
      if (o.player) { ctx.save(); ctx.beginPath(); ctx.rect(split, 0, L.W, L.H); ctx.clip(); ctx.fillStyle = pal.soft; ctx.fill(shape); ctx.restore() }
    }
    if (o.player) drawPlayer(ctx, { x: L.x, y: cy + waveH / 2 + playerH * 0.3, w: L.w, h: playerH * 0.7 }, o, L.unit)
  }
  finishPoster(ctx, L, o, watermark)
}

function drawPlay(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pal: ArtPalette) {
  ctx.fillStyle = pal.accent
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = pal.bg
  const s = r * 0.42
  ctx.beginPath(); ctx.moveTo(x - s * 0.7, y - s); ctx.lineTo(x + s * 1.05, y); ctx.lineTo(x - s * 0.7, y + s); ctx.closePath(); ctx.fill()
}

/** A music-player bar under the wave: progress line, times and the three buttons. */
function drawPlayer(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, o: WaveOptions, unit: number) {
  const pal = o.palette
  const font = fontOf(o.font)
  const lw = Math.max(1, unit * 3)
  const lineY = b.y
  ctx.lineCap = 'round'
  ctx.lineWidth = lw
  ctx.strokeStyle = pal.soft
  ctx.beginPath(); ctx.moveTo(b.x, lineY); ctx.lineTo(b.x + b.w, lineY); ctx.stroke()
  const px = b.x + b.w * o.progress
  ctx.strokeStyle = pal.ink
  ctx.beginPath(); ctx.moveTo(b.x, lineY); ctx.lineTo(px, lineY); ctx.stroke()
  ctx.fillStyle = pal.accent
  ctx.beginPath(); ctx.arc(px, lineY, lw * 2.6, 0, Math.PI * 2); ctx.fill()

  const size = Math.max(6, unit * 26)
  ctx.font = `400 ${size}px ${font.body}`
  ctx.fillStyle = rgba(pal.text, 0.75)
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'; ctx.fillText(fmtTime(o.length * o.progress), b.x, lineY + size * 0.8)
  ctx.textAlign = 'right'; ctx.fillText(fmtTime(o.length), b.x + b.w, lineY + size * 0.8)

  const cy = lineY + b.h * 0.62, r = Math.min(b.h * 0.3, unit * 48)
  drawPlay(ctx, b.x + b.w / 2, cy, r, pal)
  ctx.fillStyle = pal.ink
  for (const dir of [-1, 1]) {
    const x = b.x + b.w / 2 + dir * r * 3.2, s = r * 0.42
    ctx.beginPath(); ctx.moveTo(x - dir * s, cy - s); ctx.lineTo(x + dir * s * 0.6, cy); ctx.lineTo(x - dir * s, cy + s); ctx.closePath(); ctx.fill()
    ctx.fillRect(dir > 0 ? x + s * 0.6 : x - s * 0.6 - s * 0.3, cy - s, s * 0.3, s * 2)
  }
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
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const demo = useMemo(() => demoWave(), [])
  const wave = config.wave ?? demo
  const start = Math.min(config.start, config.end - 0.01), end = Math.max(config.end, start + 0.01)
  const length = wave.duration * (end - start)
  const values = useMemo(() => resample(wave.peaks, start, end, Math.round(config.count)), [wave, start, end, config.count])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const autoTitle = wave.name || t.defaultTitle

  const options = useMemo((): WaveOptions => ({
    values, style: config.style, gap: config.gap, round: config.round, height: config.height,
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
          <Field label={t.style}><Segmented value={config.style} onChange={(v) => set('style', v)} options={[['bars', t.bars], ['smooth', t.smooth], ['dots', t.dots], ['circle', t.circle]]} /></Field>
          {config.style !== 'smooth' && <Slider label={t.count} value={config.count} min={24} max={config.style === 'dots' ? 120 : 320} step={1} onChange={(v) => set('count', v)} />}
          {config.style !== 'smooth' && <Slider label={t.gap} value={config.gap} min={0} max={0.8} step={0.01} onChange={(v) => set('gap', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          <Slider label={t.height} value={config.height} min={0} max={1} step={0.01} onChange={(v) => set('height', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            {config.style !== 'smooth' && <Switch checked={config.round} onChange={(v) => set('round', v)}>{t.round}</Switch>}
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
      footer={config.style !== 'smooth' ? t.footer(values.length) : null} />
  )
}
