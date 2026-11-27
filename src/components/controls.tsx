import type { ReactNode } from 'react'
import { useT } from '../i18n/LanguageContext'

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function Section({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-4 border-b border-line px-6 py-6 last:border-b-0">
      {title && <h3 className="font-display text-xl leading-none text-ink">{title}</h3>}
      {children}
    </div>
  )
}

/** Small pill switch. */
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-sm text-ink">
      <span>{children}</span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-5 w-9 rounded-full bg-line transition peer-checked:bg-ink peer-focus-visible:ring-4 peer-focus-visible:ring-ink/10" />
        <span className="absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
    </label>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 rounded-full border border-line bg-white p-1">
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" onClick={() => onChange(v)}
          className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${value === v ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
          {text}
        </button>
      ))}
    </div>
  )
}

export function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between"><span className="eyebrow">{label}</span><span className="text-xs tabular-nums text-muted">{format ? format(value) : value}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full" />
    </label>
  )
}

const AUTO_STR = { en: { reset: 'Use' }, nl: { reset: 'Gebruik' } }

/**
 * A text that follows the place or event until edited. `value` null means
 * automatic: the field shows `auto` as its real content. Edited text is kept as is,
 * and an emptied field stays empty, so nothing is printed for it. A link brings the
 * automatic text back.
 */
export function AutoText({ value, auto, onChange, className = 'field', maxLength = 80, placeholder }: {
  value: string | null; auto: string; onChange: (v: string | null) => void; className?: string; maxLength?: number; placeholder?: string
}) {
  const t = useT(AUTO_STR)
  return (
    <>
      <input value={value ?? auto} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} placeholder={placeholder} className={className} />
      {value !== null && value !== auto && auto && (
        <button type="button" onClick={() => onChange(null)} className="mt-1.5 block max-w-full truncate text-left text-xs font-medium text-brass hover:text-ink">
          {t.reset} “{auto}”
        </button>
      )}
    </>
  )
}
