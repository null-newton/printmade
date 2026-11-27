import { useState } from 'react'
import { LocateFixed, Loader2, MapPin, Search } from 'lucide-react'
import { useLang, useT } from '../i18n/LanguageContext'
import { resolvePlace, timezoneAt, type PlaceResult } from '../lib/location'
import { localTz } from '../posters/star-map/time'

const STR = {
  en: {
    place: 'Place', placePh: 'City, address, plus code or coordinates…', search: 'Search', noResults: 'No places found.', myLocation: 'Use my location',
    hint: 'Also works: an address copied from Google Maps, a plus code like 53JR+7M Pecatu, coordinates (-8.8193, 115.0917 or 8°49\'09.3"S 115°05\'30.4"E) or a map link.',
    shortCodeNeedsTown: 'Add the town after a short plus code, e.g. 53JR+7M Pecatu, Bali.',
    shortCodeTownNotFound: 'The town after the plus code wasn\'t found. Try the full code (with 8 characters before the +).',
  },
  nl: {
    place: 'Plaats', placePh: 'Stad, adres, pluscode of coördinaten…', search: 'Zoeken', noResults: 'Geen plaatsen gevonden.', myLocation: 'Mijn locatie gebruiken',
    hint: 'Kan ook: een adres gekopieerd uit Google Maps, een pluscode zoals 53JR+7M Pecatu, coördinaten (-8.8193, 115.0917 of 8°49\'09.3"S 115°05\'30.4"E) of een kaartlink.',
    shortCodeNeedsTown: 'Zet de plaats na een korte pluscode, bv. 53JR+7M Pecatu, Bali.',
    shortCodeTownNotFound: 'De plaats na de pluscode werd niet gevonden. Probeer de volledige code (met 8 tekens voor de +).',
  },
}

export interface Place { place: string; lat: number; lon: number; tz: string }

/**
 * Current place, plus a search that takes town names, addresses, plus codes,
 * coordinates and map links (see lib/location.ts), and "use my location".
 * Picking a place also sets its time zone.
 */
export function PlaceSearch({ value, zones, onPick }: { value: Place; zones: string[]; onPick: (p: Place) => void }) {
  const t = useT(STR)
  const { lang } = useLang()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceResult[] | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const choose = async (r: PlaceResult) => {
    setBusy(true)
    const tz = r.tz ?? (await timezoneAt(r.lat, r.lon))
    setBusy(false)
    const country = r.detail.split(',').map((s) => s.trim()).filter(Boolean).pop() ?? ''
    onPick({
      place: [r.name, country && !/\d°/.test(country) && country !== r.name ? country : ''].filter(Boolean).join(', '),
      lat: Number(r.lat.toFixed(6)), lon: Number(r.lon.toFixed(6)),
      tz: tz && zones.includes(tz) ? tz : value.tz,
    })
    setResults(null); setMessage(null); setQuery('')
  }

  const search = async () => {
    if (!query.trim()) return
    setBusy(true); setMessage(null)
    try {
      const r = await resolvePlace(query, lang)
      if (r.kind === 'error') { setResults(null); setMessage(t[r.message]); return }
      // an exact hit (coordinates, plus code) is used straight away
      if (r.results.length === 1 && (r.results[0].id === 'coords' || r.results[0].id === 'plus')) { await choose(r.results[0]); return }
      setResults(r.results)
    } catch { setResults([]) } finally { setBusy(false) }
  }
  const locate = () => navigator.geolocation?.getCurrentPosition((pos) =>
    onPick({ place: t.myLocation, lat: Number(pos.coords.latitude.toFixed(5)), lon: Number(pos.coords.longitude.toFixed(5)), tz: localTz() }))

  return (
    <div>
      <span className="eyebrow">{t.place}</span>
      <p className="mt-1.5 flex items-center gap-1.5 text-sm"><MapPin className="size-4 shrink-0 text-brass" /><span className="font-medium">{value.place}</span>
        <span className="text-xs text-muted">{value.lat.toFixed(4)}°, {value.lon.toFixed(4)}°</span></p>
      <form className="mt-2.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); void search() }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.placePh} className="field min-w-0 flex-1" />
        <button type="submit" disabled={busy || !query.trim()} aria-label={t.search} className="btn-ink px-3.5">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
        </button>
        <button type="button" onClick={locate} title={t.myLocation} aria-label={t.myLocation} className="btn-ghost px-3"><LocateFixed className="size-4" /></button>
      </form>
      {message && <p className="mt-2 text-sm text-rose-700">{message}</p>}
      {results && (
        <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-white">
          {results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted">{t.noResults}</li>}
          {results.map((r) => (
            <li key={r.id} className="border-b border-line last:border-0">
              <button type="button" disabled={busy} onClick={() => void choose(r)} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-paper">
                <span className="font-medium">{r.name}</span>{r.detail && <span className="text-muted"> · {r.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!results && !message && <p className="mt-2 text-xs text-muted">{t.hint}</p>}
    </div>
  )
}
