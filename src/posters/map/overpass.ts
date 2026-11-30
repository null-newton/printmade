/**
 * Overpass queries shared by the posters that ask OpenStreetMap for something the
 * vector tiles don't carry (ski pistes, neighbourhood names). The main server is
 * often at capacity, so the mail.ru mirror goes first; answers are compacted by the
 * caller and kept in Cache Storage so a saved design reloads instantly.
 */

const OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter']
const memory = new Map<string, Promise<unknown>>()

/**
 * Run `query` (Overpass QL), turn the answer into a small JSON-able value with
 * `compact`, cache that under `store`/`id`, and return `expand(compact)`.
 */
export function overpass<C, T>(store: string, id: string, query: string, compact: (json: never) => C, expand: (c: C) => T): Promise<T> {
  const key = `${store}|${id}`
  let p = memory.get(key) as Promise<T> | undefined
  if (!p) {
    p = (async () => {
      const cacheUrl = `https://printmade.local/${store}/${encodeURIComponent(id)}`
      const cache = typeof caches === 'undefined' ? null : await caches.open(store).catch(() => null)
      const hit = await cache?.match(cacheUrl)
      if (hit) return expand(await hit.json())
      let last: unknown = null
      for (let attempt = 0; attempt < 4; attempt++) {
        const url = OVERPASS[attempt % OVERPASS.length]
        try {
          const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }) })
          if (!res.ok) throw new Error(`overpass ${res.status}`)
          const c = compact(await res.json() as never)
          cache?.put(cacheUrl, new Response(JSON.stringify(c), { headers: { 'content-type': 'application/json' } })).catch(() => { /* quota */ })
          return expand(c)
        } catch (e) { last = e; await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt)) }
      }
      throw last
    })()
    memory.set(key, p)
    p.catch(() => memory.delete(key))
  }
  return p
}
