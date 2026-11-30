// Bakes the built-in map data for the race and ski posters, so the shop's ready-made
// designs don't depend on busy public servers while a customer waits.
//
//   node scripts/build-map-data.mjs [courses|ski] [id…]
//
// Marathon courses: foot routing (routing.openstreetmap.de, OSRM) through the
// waypoints below, legs marked `s` drawn straight (bridges closed to walkers).
// The waypoints follow each race's published course map, which changes from year
// to year: check a course against the organiser's map before selling it.
// → src/posters/race/courses.json
//
// Ski resorts: pistes and lifts from OpenStreetMap through Overpass.
// → public/data/ski/<id>.json (same compact format ski-map/ski.ts makes at run time)

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'

const UA = 'printmade-build/0.1 (map poster data)'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- marathon courses ----------

/** [lat, lon] or [lat, lon, 's'] = straight from the previous point */
export const COURSES = {
  berlin: { name: 'Berlin Marathon', city: 'Berlin', country: 'Germany', month: 9, pts: [
    [52.5155, 13.3690], [52.5145, 13.3501], [52.5200, 13.3440], [52.5255, 13.3390], [52.5262, 13.3650], [52.5285, 13.3830],
    [52.5292, 13.4010], [52.5215, 13.4140], [52.5172, 13.4340], [52.5080, 13.4250], [52.4990, 13.4180], [52.4870, 13.4245],
    [52.4900, 13.3950], [52.4920, 13.3700], [52.4860, 13.3540], [52.4700, 13.3420], [52.4570, 13.3200], [52.4800, 13.3290],
    [52.4920, 13.3050], [52.5005, 13.3080], [52.5030, 13.3330], [52.5000, 13.3600], [52.5090, 13.3760], [52.5100, 13.3900],
    [52.5135, 13.3925], [52.5170, 13.3950], [52.5163, 13.3790], [52.5150, 13.3735],
  ] },
  boston: { name: 'Boston Marathon', city: 'Boston', country: 'United States', month: 4, pts: [
    [42.2297, -71.5190], [42.2490, -71.4890], [42.2610, -71.4630], [42.2790, -71.4160], [42.2830, -71.3480], [42.2960, -71.2930],
    [42.3240, -71.2520], [42.3420, -71.2496], [42.3390, -71.2000], [42.3380, -71.1680], [42.3360, -71.1490], [42.3440, -71.1180],
    [42.3487, -71.0952], [42.3492, -71.0870], [42.3499, -71.0786],
  ] },
  chicago: { name: 'Chicago Marathon', city: 'Chicago', country: 'United States', month: 10, pts: [
    [41.8760, -87.6205], [41.8890, -87.6240], [41.8915, -87.6280], [41.9000, -87.6282], [41.9110, -87.6330], [41.9300, -87.6390],
    [41.9465, -87.6465], [41.9300, -87.6430], [41.9100, -87.6340], [41.8960, -87.6340], [41.8840, -87.6340], [41.8810, -87.6530],
    [41.8820, -87.6770], [41.8770, -87.6600], [41.8690, -87.6500], [41.8570, -87.6560], [41.8530, -87.6330], [41.8350, -87.6320],
    [41.8340, -87.6250], [41.8670, -87.6240], [41.8673, -87.6200], [41.8720, -87.6205],
  ] },
  london: { name: 'London Marathon', city: 'London', country: 'United Kingdom', month: 4, pts: [
    [51.4680, 0.0100], [51.4800, 0.0450], [51.4900, 0.0620], [51.4860, 0.0300], [51.4830, -0.0096], [51.4800, -0.0270],
    [51.4950, -0.0470], [51.5000, -0.0550], [51.4990, -0.0700], [51.5055, -0.0754], [51.5100, -0.0600], [51.5110, -0.0350],
    [51.4980, -0.0260], [51.4900, -0.0130], [51.5050, -0.0200], [51.5100, -0.0620], [51.5090, -0.0770], [51.5100, -0.1120],
    [51.5010, -0.1240], [51.5010, -0.1350], [51.5015, -0.1405], [51.5040, -0.1350],
  ] },
  'new-york': { name: 'New York City Marathon', city: 'New York', country: 'United States', month: 11, pts: [
    [40.6030, -74.0560], [40.6150, -74.0300, 's'], [40.6600, -73.9900], [40.6840, -73.9780], [40.6890, -73.9600], [40.7100, -73.9600],
    [40.7300, -73.9540], [40.7400, -73.9520], [40.7480, -73.9480], [40.7570, -73.9540], [40.7620, -73.9600], [40.7980, -73.9340],
    [40.8040, -73.9300], [40.8100, -73.9270], [40.8150, -73.9340], [40.8000, -73.9440], [40.7850, -73.9580], [40.7700, -73.9700],
    [40.7660, -73.9760], [40.7680, -73.9820], [40.7720, -73.9770],
  ] },
  paris: { name: 'Paris Marathon', city: 'Paris', country: 'France', month: 4, pts: [
    [48.8700, 2.3070], [48.8656, 2.3212], [48.8600, 2.3400], [48.8532, 2.3691], [48.8483, 2.3958], [48.8350, 2.4330],
    [48.8290, 2.4500], [48.8260, 2.4140], [48.8380, 2.3790], [48.8530, 2.3600], [48.8560, 2.3500], [48.8590, 2.3360],
    [48.8640, 2.3200], [48.8640, 2.3020], [48.8610, 2.2900], [48.8520, 2.2790], [48.8550, 2.2550], [48.8460, 2.2490],
    [48.8650, 2.2440], [48.8720, 2.2830],
  ] },
}

const R = 6371008
const hav = (a, b) => {
  const r = Math.PI / 180
  const s = Math.sin(((b[0] - a[0]) * r) / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)))
}

/** Douglas–Peucker on [lat, lon] points, tolerance in metres. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts
  const lat0 = pts[0][0] * Math.PI / 180
  const xy = pts.map(([la, lo]) => [lo * 111320 * Math.cos(lat0), la * 110574])
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    let best = -1, bi = -1
    const [ax, ay] = xy[a], [bx, by] = xy[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * (xy[i][0] - ax) - dx * (xy[i][1] - ay)) / L; if (d > best) { best = d; bi = i } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]) }
  }
  return pts.filter((_, i) => keep[i])
}

/**
 * Routing to a waypoint a little off the road leaves an out-and-back spur. Cut every
 * loop that comes back within 25 m of where it left after less than 600 m.
 */
function dropSpurs(line) {
  const out = []
  for (let i = 0; i < line.length; i++) {
    out.push(line[i])
    let run = 0
    for (let j = i + 1; j < line.length && run < 600; j++) {
      run += hav(line[j - 1], line[j])
      if (j > i + 2 && run > 60 && hav(line[i], line[j]) < 25) { i = j; break }
    }
  }
  return out
}

async function getJson(url, init, tries = 5) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init?.headers ?? {}) } })
      if (res.ok) return await res.json()
      if (i >= tries) throw new Error(`${res.status} ${url.slice(0, 80)}`)
    } catch (e) { if (i >= tries) throw e }
    await sleep(2000 * 2 ** i)
  }
}

async function buildCourses(only) {
  const out = existsSync('src/posters/race/courses.json') ? JSON.parse(readFileSync('src/posters/race/courses.json', 'utf8')) : {}
  for (const [id, c] of Object.entries(COURSES)) {
    if (only.length && !only.includes(id)) continue
    const line = [[c.pts[0][0], c.pts[0][1]]]
    // route runs of non-straight legs in one request (OSRM takes many waypoints)
    let i = 1
    while (i < c.pts.length) {
      if (c.pts[i][2] === 's') { line.push([c.pts[i][0], c.pts[i][1]]); i++; continue }
      let j = i
      while (j < c.pts.length && c.pts[j][2] !== 's') j++
      const run = [c.pts[i - 1], ...c.pts.slice(i, j)]
      const coords = run.map((p) => `${p[1]},${p[0]}`).join(';')
      const r = await getJson(`https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coords}?overview=full&geometries=geojson&continue_straight=true`)
      for (const [lo, la] of r.routes[0].geometry.coordinates.slice(1)) line.push([la, lo])
      i = j
      await sleep(1100)
    }
    const clean = dropSpurs(dropSpurs(line))
    let dist = 0
    for (let k = 1; k < clean.length; k++) dist += hav(clean[k - 1], clean[k])
    const pts = simplify(clean, 4).map(([la, lo]) => [Number(la.toFixed(5)), Number(lo.toFixed(5))])
    out[id] = { name: c.name, city: c.city, country: c.country, month: c.month, routed: Math.round(dist), pts: pts.flat() }
    console.log(`${id}: ${pts.length} points, routed ${(dist / 1000).toFixed(2)} km`)
  }
  mkdirSync('src/posters/race', { recursive: true })
  writeFileSync('src/posters/race/courses.json', JSON.stringify(out))
}

// ---------- ski resorts ----------

export const RESORTS = {
  zermatt: { name: 'Zermatt', country: 'Switzerland', box: [45.93, 7.65, 46.03, 7.81] },
  verbier: { name: 'Verbier', country: 'Switzerland', box: [46.06, 7.19, 46.13, 7.33] },
  'st-anton': { name: 'St. Anton am Arlberg', country: 'Austria', box: [47.11, 10.12, 47.18, 10.30] },
  kitzbuehel: { name: 'Kitzbühel', country: 'Austria', box: [47.38, 12.27, 47.47, 12.45] },
  'val-disere': { name: "Val d'Isère & Tignes", country: 'France', box: [45.39, 6.86, 45.49, 7.04] },
  chamonix: { name: 'Chamonix', country: 'France', box: [45.88, 6.82, 46.01, 7.00] },
  whistler: { name: 'Whistler Blackcomb', country: 'Canada', box: [50.04, -123.00, 50.12, -122.86] },
  vail: { name: 'Vail', country: 'United States', box: [39.57, -106.42, 39.65, -106.28] },
  niseko: { name: 'Niseko United', country: 'Japan', box: [42.83, 140.63, 42.89, 140.73] },
}

const DIFF = { novice: 0, easy: 1, intermediate: 2, advanced: 3, expert: 4, freeride: 5, extreme: 5 }
const LIFT = { cable_car: 0, gondola: 0, mixed_lift: 0, chair_lift: 1, drag_lift: 2, 't-bar': 2, 'j-bar': 2, platter: 2, rope_tow: 2, magic_carpet: 2 }
const OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter']

/**
 * Overpass JSON → compact resort data:
 * { p: [[difficulty 0–5 | -1, area 0/1, name, lat0, lon0, lat1, lon1, …]], l: [[kind 0–2, name, lat0, lon0, …]] }
 */
export function compact(json) {
  const p = [], l = []
  for (const el of json.elements) {
    if (el.type !== 'way' || !el.geometry) continue
    const t = el.tags ?? {}
    const pts = simplify(el.geometry.map((g) => [g.lat, g.lon]), 3).flatMap(([la, lo]) => [Number(la.toFixed(5)), Number(lo.toFixed(5))])
    if (t['piste:type'] === 'downhill') {
      const area = t.area === 'yes' || (pts[0] === pts[pts.length - 2] && pts[1] === pts[pts.length - 1] && pts.length > 6)
      p.push([DIFF[t['piste:difficulty']] ?? -1, area ? 1 : 0, t['piste:name'] ?? t.name ?? '', ...pts])
    } else if (t.aerialway && t.aerialway in LIFT) l.push([LIFT[t.aerialway], t.name ?? '', ...pts])
  }
  return { p, l }
}

async function buildSki(only) {
  mkdirSync('public/data/ski', { recursive: true })
  for (const [id, r] of Object.entries(RESORTS)) {
    if (only.length && !only.includes(id)) continue
    const q = `[out:json][timeout:90];(way["piste:type"="downhill"](${r.box.join(',')});way["aerialway"](${r.box.join(',')}););out tags geom;`
    let json = null
    for (const url of OVERPASS) {
      try { json = await getJson(url, { method: 'POST', body: new URLSearchParams({ data: q }) }, 3); break } catch (e) { console.warn(`${id}: ${e.message}`) }
    }
    if (!json) { console.error(`${id}: failed`); continue }
    const c = compact(json)
    const file = `public/data/ski/${id}.json`
    writeFileSync(file, JSON.stringify(c))
    console.log(`${id}: ${c.p.length} pistes, ${c.l.length} lifts, ${(readFileSync(file).length / 1024).toFixed(0)} kB`)
    await sleep(3000)
  }
}

const [what = 'all', ...only] = process.argv.slice(2)
if (what === 'all' || what === 'courses') await buildCourses(only)
if (what === 'all' || what === 'ski') await buildSki(only)
