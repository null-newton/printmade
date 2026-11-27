/**
 * The family tree and timeline posters are typed as plain text:
 *
 * Tree — one family per line, children indented under their parents, partners joined
 * with "&" (or "+"), years in brackets:
 *
 *   Jan Peeters (1921–1999) & Maria Claes (1925–2010)
 *     Luc Peeters (1950)
 *       Emma Peeters (1980)
 *
 * Timeline — one moment per line, the date and what happened separated by " — ",
 * " - ", "|" or ":".
 */

export interface Person { name: string; dates: string }
export interface FamilyNode { people: Person[]; children: FamilyNode[] }

export function parseTree(text: string): FamilyNode[] {
  const roots: FamilyNode[] = []
  const stack: { indent: number; node: FamilyNode }[] = []
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue
    const indent = (raw.match(/^[ \t]*/)?.[0] ?? '').replace(/\t/g, '    ').length
    const people = raw.trim().split(/\s+[&+]\s+/).map((p): Person => {
      const m = p.match(/^(.*?)\s*\(([^)]*)\)\s*$/)
      return m ? { name: m[1].trim(), dates: m[2].trim() } : { name: p.trim(), dates: '' }
    }).filter((p) => p.name)
    if (!people.length) continue
    const node: FamilyNode = { people, children: [] }
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop()
    if (stack.length) stack[stack.length - 1].node.children.push(node)
    else roots.push(node)
    stack.push({ indent, node })
  }
  return roots
}

export interface Moment { date: string; text: string }

export function parseTimeline(text: string): Moment[] {
  return text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const m = l.match(/^(.+?)\s+[—–-]\s+(.+)$/) ?? l.match(/^([^|]+?)\s*\|\s*(.+)$/) ?? l.match(/^([^:]+?):\s+(.+)$/)
    return m ? { date: m[1].trim(), text: m[2].trim() } : { date: '', text: l }
  })
}

/** Surname of the first person in the tree (its last word), for the automatic title. */
export function familyName(roots: FamilyNode[]) {
  const name = roots[0]?.people[0]?.name ?? ''
  return name.split(/\s+/).slice(-1)[0] ?? ''
}

// ---------- tree layout ----------

export interface Placed {
  node: FamilyNode
  level: number
  /** centre along the breadth axis (across siblings), in em */
  b: number
  /** size along the breadth axis, in em */
  breadth: number
  /** size along the depth axis (generations), in em */
  depth: number
  children: Placed[]
}

export interface TreeLayout { roots: Placed[]; breadth: number; levels: { start: number; size: number }[]; depth: number }

/**
 * Tidy-enough tree layout: each subtree is as wide as its widest of (own box,
 * children side by side), parents centred over their children. Sizes are in em
 * of the name font; `measure` gives a node's box.
 */
export function layoutTree(roots: FamilyNode[], measure: (n: FamilyNode) => { breadth: number; depth: number }, gap = 1.1, levelGap = 2.2): TreeLayout {
  const span = new Map<FamilyNode, number>()
  const box = new Map<FamilyNode, { breadth: number; depth: number }>()
  const levelSize: number[] = []
  const walk = (n: FamilyNode, level: number): number => {
    const m = measure(n)
    box.set(n, m)
    levelSize[level] = Math.max(levelSize[level] ?? 0, m.depth)
    const kids = n.children.map((c) => walk(c, level + 1))
    const kidsW = kids.reduce((s, w) => s + w, 0) + gap * Math.max(0, kids.length - 1)
    const w = Math.max(m.breadth, kidsW)
    span.set(n, w)
    return w
  }
  const total = roots.map((r) => walk(r, 0)).reduce((s, w) => s + w, 0) + gap * 1.5 * Math.max(0, roots.length - 1)

  const place = (n: FamilyNode, left: number, level: number): Placed => {
    const w = span.get(n)!
    const kidsW = n.children.reduce((s, c) => s + span.get(c)!, 0) + gap * Math.max(0, n.children.length - 1)
    let x = left + (w - kidsW) / 2
    const children = n.children.map((c) => { const p = place(c, x, level + 1); x += span.get(c)! + gap; return p })
    // centre over the children's centres (not their spans), so lines stay balanced
    const b = children.length ? (children[0].b + children[children.length - 1].b) / 2 : left + w / 2
    const m = box.get(n)!
    return { node: n, level, b: Math.min(Math.max(b, left + m.breadth / 2), left + w - m.breadth / 2), breadth: m.breadth, depth: m.depth, children }
  }
  let left = 0
  const placed = roots.map((r) => { const p = place(r, left, 0); left += span.get(r)! + gap * 1.5; return p })
  const levels: { start: number; size: number }[] = []
  let d = 0
  for (const size of levelSize) { levels.push({ start: d, size }); d += size + levelGap }
  return { roots: placed, breadth: total, levels, depth: Math.max(0, d - levelGap) }
}
