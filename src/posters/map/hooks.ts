import { useEffect, useRef, useState } from 'react'
import { fetchElevation, fetchMapData, type BBox, type Detail, type Elevation, type MapData } from './geo'

export interface Loaded<T> { data: T | null; loading: boolean; error: boolean }

/**
 * Load something identified by `key` (null = nothing to load), waiting `delay` ms
 * after the last change so sliders don't fire a request per step. The previous
 * result stays available while the next one loads.
 */
export function useLoaded<T>(key: string | null, load: () => Promise<T>, delay = 700): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ data: null, loading: key !== null, error: false })
  const loadRef = useRef(load)
  useEffect(() => { loadRef.current = load })
  useEffect(() => {
    if (key === null) return
    let live = true
    const start = setTimeout(() => {
      setState((s) => ({ ...s, loading: true, error: false }))
      loadRef.current().then(
        (data) => { if (live) setState({ data, loading: false, error: false }) },
        () => { if (live) setState((s) => ({ ...s, loading: false, error: true })) },
      )
    }, delay)
    return () => { live = false; clearTimeout(start) }
  }, [key, delay])
  return state
}

const boxKey = (b: BBox) => [b.s, b.w, b.n, b.e].map((v) => v.toFixed(5)).join(',')

export function useMapData(box: BBox | null, detail: Detail): Loaded<MapData> {
  return useLoaded(box ? `${boxKey(box)}|${detail}` : null, () => fetchMapData(box!, detail), 350)
}

export function useElevation(box: BBox | null, samples = 520): Loaded<Elevation> {
  return useLoaded(box ? `${boxKey(box)}|${samples}` : null, () => fetchElevation(box!, samples), 500)
}

/** Map data for several boxes at once (one result per box, in order). */
export function useMapDataList(boxes: BBox[] | null, detail: Detail): Loaded<MapData[]> {
  return useLoaded(boxes && boxes.length ? `${boxes.map(boxKey).join(';')}|${detail}` : null, () => Promise.all(boxes!.map((b) => fetchMapData(b, detail))), 450)
}
