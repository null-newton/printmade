import { useEffect, useState } from 'react'
import { loadPosterFonts } from '../star-map/render'

/** True once the poster fonts can be drawn on canvas (redraw when it flips). */
export function usePosterFonts() {
  const [ready, setReady] = useState(false)
  useEffect(() => { loadPosterFonts().then(() => setReady(true)) }, [])
  return ready
}
