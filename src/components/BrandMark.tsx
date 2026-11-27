import { BRAND } from '../lib/brand'

/** Logo + name, followed by the current poster type. */
export function BrandMark({ posterName }: { posterName?: string }) {
  return (
    <a href="#/" className="flex items-center gap-3">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className="font-display text-[1.7rem] font-medium leading-none tracking-tight">{BRAND.name}</span>
      {posterName && <span className="hidden border-l border-line pl-3 text-xs uppercase tracking-[0.18em] text-muted md:inline">{posterName}</span>}
    </a>
  )
}
