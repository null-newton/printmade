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

const LOG_STEPS = 200

/** Three significant figures (0.152, 1.37, 27.4): finer than one notch (about 2%), so every notch moves the value. */
const roundSig = (v: number) => Number(v.toPrecision(3))

/**
 * A range slider. `scale="log"` spreads a wide range (a map from 300 m to 30 km)
 * so each bit of travel zooms by the same factor: fine control at the small end,
 * big strides at the large end. `step` is then unused; values keep three significant figures.
 */
export function Slider({ label, value, min, max, step, onChange, format, scale = 'linear' }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string; scale?: 'linear' | 'log' }) {
  const log = scale === 'log' && min > 0
  const toPos = (v: number) => Math.round((Math.log(Math.min(max, Math.max(min, v)) / min) / Math.log(max / min)) * LOG_STEPS)
  const fromPos = (p: number) => Math.min(max, Math.max(min, roundSig(min * (max / min) ** (p / LOG_STEPS))))
  return (
    <label className="block">
      <span className="flex items-baseline justify-between"><span className="eyebrow">{label}</span><span className="text-xs tabular-nums text-muted">{format ? format(value) : value}</span></span>
      {log
        ? <input type="range" min={0} max={LOG_STEPS} step={1} value={toPos(value)} onChange={(e) => onChange(fromPos(Number(e.target.value)))} className="mt-2 w-full" />
        : <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full" />}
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
