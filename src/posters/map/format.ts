// Small text helpers shared by the map posters.

/** Split "City, Region, Country" into the first part and the rest. */
export function splitPlace(place: string): [string, string] {
  const [a, ...b] = place.split(',').map((s) => s.trim())
  return [a ?? '', b.join(', ')]
}

/** Metres with a thin-space thousands separator (as on the contour map). */
export const metres = (m: number) => `${Math.round(m).toLocaleString('en').replace(/,/g, ' ')} m`
