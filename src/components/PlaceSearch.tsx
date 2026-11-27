import { useState } from 'react'
import { LocateFixed, Loader2, MapPin, Search } from 'lucide-react'
import { useLang, useT } from '../i18n/LanguageContext'
import { localTz } from '../posters/star-map/time'

const STR = {
  en: { place: 'Place', placePh: 'Search a city or address…', search: 'Search', noResults: 'No places found.', myLocation: 'Use my location' },
  nl: { place: 'Plaats', placePh: 'Zoek een stad of adres…', search: 'Zoeken', noResults: 'Geen plaatsen gevonden.', myLocation: 'Mijn locatie gebruiken' },
}

export interface Place { place: string; lat: number; lon: number; tz: string }

interface GeoResult { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number; timezone?: string }

/** Current place, plus a search (Open-Meteo geocoding) and "use my location". Picking a place also sets its time zone. */
export function PlaceSearch({ value, zones, onPick }: { value: Place; zones: string[]; onPick: (p: Place) => void }) {
  const t = useT(STR)
  const { lang } = useLang()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeoResult[] | null>(null)
  const [searching, setSearching] = useState(false)

  const search = async () => {
    if (!query.trim()) return
    setSearching(true)
    try {
      const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
      url.search = new URLSearchParams({ name: query.trim(), count: '6', language: lang, format: 'json' }).toString()
      const json = await (await fetch(url)).json()
      setResults(json.results ?? [])
    } catch { setResults([]) } finally { setSearching(false) }
  }
  const pick = (r: GeoResult) => {
    onPick({ place: [r.name, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude, tz: r.timezone && zones.includes(r.timezone) ? r.timezone : value.tz })
    setResults(null); setQuery('')
  }
  const locate = () => navigator.geolocation?.getCurrentPosition((pos) =>
    onPick({ place: t.myLocation, lat: Number(pos.coords.latitude.toFixed(4)), lon: Number(pos.coords.longitude.toFixed(4)), tz: localTz() }))

  return (
    <div>
      <span className="eyebrow">{t.place}</span>
      <p className="mt-1.5 flex items-center gap-1.5 text-sm"><MapPin className="size-4 shrink-0 text-brass" /><span className="font-medium">{value.place}</span>
        <span className="text-xs text-muted">{value.lat.toFixed(3)}°, {value.lon.toFixed(3)}°</span></p>
      <form className="mt-2.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); void search() }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.placePh} className="field min-w-0 flex-1" />
        <button type="submit" disabled={searching || !query.trim()} aria-label={t.search} className="btn-ink px-3.5">
          {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
        </button>
        <button type="button" onClick={locate} title={t.myLocation} aria-label={t.myLocation} className="btn-ghost px-3"><LocateFixed className="size-4" /></button>
      </form>
      {results && (
        <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-white">
          {results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted">{t.noResults}</li>}
          {results.map((r) => (
            <li key={r.id} className="border-b border-line last:border-0">
              <button type="button" onClick={() => pick(r)} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-paper">
                <span className="font-medium">{r.name}</span><span className="text-muted">{[r.admin1, r.country].filter(Boolean).length ? ' · ' + [r.admin1, r.country].filter(Boolean).join(', ') : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
