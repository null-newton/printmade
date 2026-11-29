import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { FAMOUS, parseGame } from './game'
import { renderChess, type BoardLook, type ChessOptions, type Style } from './render'

const APP_ID = 'chess'

const STR = {
  en: {
    steps: { game: 'Game', text: 'Words', style: 'Style', board: 'Board' },
    loading: 'Setting up the pieces…',
    gameTitle: 'The game', gameLead: 'Pick a famous game, or paste your own in PGN, the notation every chess site exports (on Lichess or Chess.com: Share → PGN). Plain moves like "1. e4 e5 2. Nf3" work too.',
    pick: 'Start from', own: 'My own game', pgn: 'Moves (PGN)',
    read: (n: number) => `${n} moves read`, stopped: (w: string, n: number) => `Stopped at “${w}”: that move isn't possible after the ${n} before it.`,
    textLead: 'The title and lines follow the game until you change them. An emptied field is left off the design.',
    subtitlePh: 'Our first game, Christmas 2025', showPlayers: 'Players', showEvent: 'Place and year', showResult: 'Result and length',
    boardTitle: 'The board', style: 'Moves as', lines: 'Lines', arcs: 'Arcs', dots: 'Squares',
    board: 'Board', checker: 'Squares', grid: 'Grid', none: 'None',
    weight: 'Line weight', coords: 'Letters and numbers', final: 'Final position', moveList: 'Moves written out', flip: "Black's side at the bottom",
    defaultTitle: 'Our game', moves: (n: number) => `${n} moves`, vs: '–',
  },
  nl: {
    steps: { game: 'Partij', text: 'Woorden', style: 'Stijl', board: 'Bord' },
    loading: 'De stukken opzetten…',
    gameTitle: 'De partij', gameLead: 'Kies een beroemde partij, of plak je eigen in PGN, de notatie die elke schaaksite exporteert (op Lichess of Chess.com: Delen → PGN). Gewone zetten zoals "1. e4 e5 2. Pf3" in Engelse notatie (Nf3) werken ook.',
    pick: 'Begin van', own: 'Mijn eigen partij', pgn: 'Zetten (PGN)',
    read: (n: number) => `${n} zetten gelezen`, stopped: (w: string, n: number) => `Gestopt bij “${w}”: die zet kan niet na de ${n} ervoor.`,
    textLead: 'Titel en regels volgen de partij tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Onze eerste partij, Kerstmis 2025', showPlayers: 'Spelers', showEvent: 'Plaats en jaar', showResult: 'Uitslag en lengte',
    boardTitle: 'Het bord', style: 'Zetten als', lines: 'Lijnen', arcs: 'Bogen', dots: 'Velden',
    board: 'Bord', checker: 'Velden', grid: 'Raster', none: 'Geen',
    weight: 'Lijndikte', coords: 'Letters en cijfers', final: 'Eindstelling', moveList: 'Zetten uitgeschreven', flip: 'Zwart onderaan',
    defaultTitle: 'Onze partij', moves: (n: number) => `${n} zetten`, vs: '–',
  },
}

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    gameId: 'opera', pgn: FAMOUS[0].pgn,
    titleText: null as string | null, subtitle: '', showPlayers: true, showEvent: true, showResult: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<ArtPalette>,
    style: 'arcs' as Style, board: 'checker' as BoardLook, coords: true, final: true, moveList: false, flip: false, weight: 0.3,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const game = useMemo(() => parseGame(config.pgn), [config.pgn])
  const famous = FAMOUS.find((g) => g.id === config.gameId)
  const tags = game.tags
  const autoTitle = famous ? famous.name[lang].split(' · ')[0] : tags.Event && tags.Event !== '?' ? tags.Event : t.defaultTitle
  const year = /^\d{4}/.exec(tags.Date ?? '')?.[0] ?? ''
  const site = (tags.Site ?? '').replace(/\s+[A-Z]{3}$/, '').replace(/^\?$/, '')
  const full = Math.ceil(game.moves.length / 2)
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper

  const options = useMemo((): ChessOptions => ({
    game, style: config.style, board: config.board, coords: config.coords, final: config.final, moveList: config.moveList, flip: config.flip, weight: config.weight,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [
      config.showPlayers && (tags.White || tags.Black) ? `${tags.White ?? '?'} ${t.vs} ${tags.Black ?? '?'}` : '',
      config.showEvent ? [site, year].filter(Boolean).join(' · ') : '',
      config.showResult ? [game.result && game.result !== '*' ? game.result.replace(/1\/2/g, '½') : '', t.moves(full)].filter(Boolean).join(' · ') : '',
    ],
  }), [game, config, theme, autoTitle, tags, t, site, year, full])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderChess(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderChess(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const steps = [
    {
      id: 'game', label: t.steps.game, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.gameTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.gameLead}</p>
          </div>
          <Field label={t.pick}>
            <select value={config.gameId} className="field" onChange={(e) => {
              const id = e.target.value, g = FAMOUS.find((x) => x.id === id)
              setConfig((c) => ({ ...c, gameId: id, pgn: g ? g.pgn : c.pgn, titleText: null }))
            }}>
              {FAMOUS.map((g) => <option key={g.id} value={g.id}>{g.name[lang]}</option>)}
              <option value="own">{t.own}</option>
            </select>
          </Field>
          <Field label={t.pgn}>
            <textarea value={config.pgn} onChange={(e) => { const v = e.target.value; setConfig((c) => ({ ...c, pgn: v, gameId: 'own' })) }} rows={10} maxLength={20000} spellCheck={false}
              className="field min-h-48 resize-y font-mono text-xs leading-relaxed" />
          </Field>
          {game.error ? <p className="text-sm text-rose-700">{t.stopped(game.error, game.moves.length)}</p>
            : <p className="text-xs text-muted">{t.read(game.moves.length)}</p>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showPlayers} onChange={(v) => set('showPlayers', v)}>{t.showPlayers}</Switch>
            <Switch checked={config.showEvent} onChange={(v) => set('showEvent', v)}>{t.showEvent}</Switch>
            <Switch checked={config.showResult} onChange={(v) => set('showResult', v)}>{t.showResult}</Switch>
          </div>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'soft', 'text']} />,
    },
    {
      id: 'board', label: t.steps.board, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.boardTitle}</h2>
          <Field label={t.style}><Segmented value={config.style} onChange={(v) => set('style', v)} options={[['lines', t.lines], ['arcs', t.arcs], ['dots', t.dots]]} /></Field>
          <Field label={t.board}><Segmented value={config.board} onChange={(v) => set('board', v)} options={[['checker', t.checker], ['grid', t.grid], ['none', t.none]]} /></Field>
          {config.style !== 'dots' && <Slider label={t.weight} value={config.weight} min={0} max={1} step={0.01} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.coords} onChange={(v) => set('coords', v)}>{t.coords}</Switch>
            <Switch checked={config.final} onChange={(v) => set('final', v)}>{t.final}</Switch>
            <Switch checked={config.moveList} onChange={(v) => set('moveList', v)}>{t.moveList}</Switch>
            <Switch checked={config.flip} onChange={(v) => set('flip', v)}>{t.flip}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['gameId', 'pgn', 'titleText', 'subtitle', 'showPlayers', 'showEvent', 'showResult']}
      fileName={`chess-${slug(options.title, 'game')}`} pdfTitle={options.title || 'Chess game'}
      footer={t.moves(full)} />
  )
}
