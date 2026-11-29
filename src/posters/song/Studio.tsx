import { useCallback, useMemo, useRef, useState } from 'react'
import { FileUp, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, hash128, rng, slug, type ArtPalette } from '../personal/art'
import { StyleStep } from '../personal/ui'
import { fmtTime, readAudio, resample } from '../sound-wave/audio'
import { renderSong, type Cover, type Like, type SongOptions } from './render'

const APP_ID = 'song'
const BARS = 72

const STR = {
  en: {
    steps: { song: 'Song', lyrics: 'Lyrics', style: 'Style', player: 'Player' },
    loading: 'Tuning up…',
    songTitle: 'Your song', songLead: 'The song from your first dance, a road trip, a lullaby. Add the audio file to draw its real wave, or leave it and the wave is made from the title.',
    song: 'Song title', artist: 'Artist', length: 'Length', lengthPh: '3:45', dedication: 'Line at the bottom', dedicationPh: 'Our first dance · 14 June 2025',
    upload: 'Add the audio file', drop: 'optional · mp3, m4a, wav', reading: 'Reading the sound…', badFile: 'That file could not be read as audio.', remove: 'Use the made-up wave',
    lyricsTitle: 'The lyrics', lyricsLead: 'Type the lines that matter to you; a few lines read best. Line breaks are kept. Leave it empty and the cover shows the title.',
    lyricsPh: 'Type your favourite lines here…', align: 'Alignment', left: 'Left', center: 'Centred',
    playerTitle: 'The player', cover: 'Cover', ink: 'Ink', accent: 'Accent', none: 'No cover',
    like: 'Heart', likeNone: 'None', likeOutline: 'Outline', likeFilled: 'Filled',
    wave: 'Wave above the player', progress: 'Played so far', frame: 'Fine border around the design',
    footer: (s: string) => s,
  },
  nl: {
    steps: { song: 'Lied', lyrics: 'Tekst', style: 'Stijl', player: 'Speler' },
    loading: 'Even stemmen…',
    songTitle: 'Jullie lied', songLead: 'Het lied van jullie eerste dans, een roadtrip, een slaapliedje. Voeg het audiobestand toe voor de echte golf, of laat het weg en de golf wordt gemaakt uit de titel.',
    song: 'Titel', artist: 'Artiest', length: 'Lengte', lengthPh: '3:45', dedication: 'Regel onderaan', dedicationPh: 'Onze eerste dans · 14 juni 2025',
    upload: 'Voeg het audiobestand toe', drop: 'optioneel · mp3, m4a, wav', reading: 'Geluid lezen…', badFile: 'Dat bestand kon niet als audio gelezen worden.', remove: 'Gemaakte golf gebruiken',
    lyricsTitle: 'De tekst', lyricsLead: 'Typ de regels die voor jou tellen; een paar regels lezen het mooist. Regeleindes blijven staan. Laat je het leeg, dan toont de hoes de titel.',
    lyricsPh: 'Typ hier je favoriete regels…', align: 'Uitlijning', left: 'Links', center: 'Gecentreerd',
    playerTitle: 'De speler', cover: 'Hoes', ink: 'Inkt', accent: 'Accent', none: 'Geen hoes',
    like: 'Hartje', likeNone: 'Geen', likeOutline: 'Omlijnd', likeFilled: 'Gevuld',
    wave: 'Golf boven de speler', progress: 'Al afgespeeld', frame: 'Fijne rand rond het ontwerp',
    footer: (s: string) => s,
  },
}

/** A wave that looks like music, made from the title so it stays the same for the same song. */
function madeUpBars(seed: string, n: number) {
  const r = rng(hash128(`song ${seed}`))
  const out: number[] = []
  let level = 0.5
  for (let i = 0; i < n; i++) {
    // verses and choruses: a slow swell, with the beat on top
    level += (r() - 0.5) * 0.22
    level = Math.min(0.95, Math.max(0.3, level))
    out.push(Math.min(1, Math.max(0.12, level * (0.62 + 0.38 * r()))))
  }
  return out
}

const parseLength = (s: string) => {
  const m = /^\s*(\d{1,2}):([0-5]?\d)\s*$/.exec(s)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

export function Studio() {
  const t = useT(STR)
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    song: 'Slow Dance in the Kitchen', artist: 'The Paper Lanterns', length: 225, dedication: '',
    lyrics: 'And if the night forgets us,\nI will still remember this:\nyour hand, the kitchen light,\nthe song we didn\'t miss.',
    audioBars: null as number[] | null, audioName: '',
    cover: 'ink' as Cover, align: 'left' as 'left' | 'center', like: 'filled' as Like, wave: true, progress: 0.42, frame: false,
    theme: 'paper', font: 'playfair', colors: {} as Partial<ArtPalette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))
  const [lengthText, setLengthText] = useState<string | null>(null)

  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const bars = useMemo(() => (config.wave ? config.audioBars ?? madeUpBars(`${config.song}|${config.artist}`, BARS) : null), [config.wave, config.audioBars, config.song, config.artist])
  const options = useMemo((): SongOptions => ({
    song: config.song, artist: config.artist, lyrics: config.lyrics, dedication: config.dedication,
    length: config.length, progress: config.progress, cover: config.cover, align: config.align, like: config.like, bars,
    palette: { ...theme.palette, ...config.colors }, font: config.font, frame: config.frame,
  }), [config, bars, theme])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderSong(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderSong(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const fileRef = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState(false)
  const load = async (file: File | undefined) => {
    if (!file) return
    setReading(true); setProblem(false)
    try {
      const wave = await readAudio(await file.arrayBuffer(), file.name.replace(/\.[a-z0-9]{2,5}$/i, ''))
      setConfig((c) => ({ ...c, audioBars: resample(wave.peaks, 0, 1, BARS).map((v) => Math.round(v * 1000) / 1000), audioName: wave.name, length: Math.round(wave.duration) }))
      setLengthText(null)
    } catch { setProblem(true) } finally { setReading(false) }
  }

  const steps = [
    {
      id: 'song', label: t.steps.song, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.songTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.songLead}</p>
          </div>
          <Field label={t.song}><input value={config.song} onChange={(e) => set('song', e.target.value)} maxLength={60} className="field font-display text-lg" /></Field>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <Field label={t.artist}><input value={config.artist} onChange={(e) => set('artist', e.target.value)} maxLength={60} className="field" /></Field>
            <Field label={t.length}><input value={lengthText ?? fmtTime(config.length)} placeholder={t.lengthPh} inputMode="numeric"
              onChange={(e) => { setLengthText(e.target.value); const s = parseLength(e.target.value); if (s) set('length', s) }} onBlur={() => setLengthText(null)} className="field tabular-nums" /></Field>
          </div>
          <Field label={t.dedication}><input value={config.dedication} onChange={(e) => set('dedication', e.target.value)} placeholder={t.dedicationPh} maxLength={80} className="field" /></Field>
          <div className="rounded-xl border-2 border-dashed border-line bg-white px-4 py-5 text-center">
            <input ref={fileRef} type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
            <button type="button" disabled={reading} onClick={() => fileRef.current?.click()} className="btn-ghost"><FileUp className="size-4" />{t.upload}</button>
            <p className="mt-2 text-xs text-muted">{t.drop}</p>
          </div>
          {reading && <p className="animate-pulse text-sm text-muted">{t.reading}</p>}
          {problem && <p className="text-sm text-rose-700">{t.badFile}</p>}
          {config.audioBars && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium">{config.audioName}</span>
              <button type="button" onClick={() => setConfig((c) => ({ ...c, audioBars: null, audioName: '' }))} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brass hover:text-ink"><X className="size-3.5" />{t.remove}</button>
            </div>
          )}
        </Section>
      ),
    },
    {
      id: 'lyrics', label: t.steps.lyrics, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.lyricsTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.lyricsLead}</p>
          </div>
          <textarea value={config.lyrics} onChange={(e) => set('lyrics', e.target.value)} placeholder={t.lyricsPh} rows={8} maxLength={600} className="field min-h-40 resize-y leading-relaxed" />
          <Field label={t.align}><Segmented value={config.align} onChange={(v) => set('align', v)} options={[['left', t.left], ['center', t.center]]} /></Field>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'soft', 'text']} />,
    },
    {
      id: 'player', label: t.steps.player, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.playerTitle}</h2>
          <Field label={t.cover}><Segmented value={config.cover} onChange={(v) => set('cover', v)} options={[['ink', t.ink], ['accent', t.accent], ['none', t.none]]} /></Field>
          <Field label={t.like}><Segmented value={config.like} onChange={(v) => set('like', v)} options={[['none', t.likeNone], ['outline', t.likeOutline], ['filled', t.likeFilled]]} /></Field>
          <Slider label={t.progress} value={config.progress} min={0} max={1} step={0.005} onChange={(v) => set('progress', v)} format={(v) => fmtTime(v * config.length)} />
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.wave} onChange={(v) => set('wave', v)}>{t.wave}</Switch>
            <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['song', 'artist', 'length', 'dedication', 'lyrics', 'audioBars', 'audioName']}
      fileName={`song-${slug(config.song, 'song')}`} pdfTitle={config.song || 'Song'}
      footer={t.footer(`${config.artist ? `${config.artist} · ` : ''}${fmtTime(config.length)}`)} />
  )
}
