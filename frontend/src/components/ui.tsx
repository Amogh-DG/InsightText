import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { prefersReducedMotion, pretty, TARGET_F1 } from '../lib/format'

/** Full-bleed indigo strip that opens a page with its live summary. */
export const Band: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <section className={`-mx-4 sm:-mx-6 xl:-mx-8 -mt-6 px-4 sm:px-6 xl:px-8 py-6 bg-band border-b border-band-line/60 ${className}`}>
    {children}
  </section>
)

export const Panel: React.FC<{
  title?: React.ReactNode
  aside?: React.ReactNode
  children: React.ReactNode
  className?: string
  flush?: boolean
}> = ({ title, aside, children, className = '', flush }) => (
  <section className={`panel min-w-0 flex flex-col ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}>
    {(title || aside) && (
      <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${flush ? 'px-5 pt-5 pb-3' : 'mb-4'}`}>
        {title && <h2 className="panel-title">{title}</h2>}
        {aside}
      </div>
    )}
    {children}
  </section>
)

/** Counts to its value when the value changes; renders the final value under reduced motion. */
export const CountUp: React.FC<{ value: number; decimals?: number }> = ({ value, decimals = 0 }) => {
  const [shown, setShown] = useState(value)
  const from = useRef(0)

  useEffect(() => {
    const start = from.current
    from.current = value
    if (start === value || prefersReducedMotion() || document.hidden) {
      setShown(value)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / 700))
      setShown(start + (value - start) * (1 - Math.pow(1 - p, 4)))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      from.current = start
    }
  }, [value])

  return (
    <span className="num">
      {shown.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
    </span>
  )
}

export type BarRow = { key: string; label: string; value: number; color?: string; note?: string }

/** Horizontal bars. Pass onPick to make every row a toggle. */
export const Bars: React.FC<{
  rows: BarRow[]
  color?: string
  max?: number
  active?: string | null
  onPick?: (key: string) => void
}> = ({ rows, color = '#6a83ff', max = 100, active, onPick }) => (
  <ul className="flex flex-col gap-1 -mx-2">
    {rows.map((r, i) => {
      const body = (
        <>
          <span className="flex justify-between gap-3 mb-1.5">
            <span className="text-soft truncate">{r.label}</span>
            <span className="num text-fg font-semibold shrink-0">{r.note ?? `${r.value}%`}</span>
          </span>
          <span className={`block h-2 rounded-r ${max === 100 ? 'bg-white/6' : ''}`}>
            <span
              className="bar-fill block"
              style={{
                width: `${Math.max(0.5, Math.min(100, (r.value / (max || 1)) * 100))}%`,
                backgroundColor: r.color || color,
                animationDelay: `${Math.min(i, 6) * 45}ms`
              }}
            />
          </span>
        </>
      )
      const dim = active && active !== r.key ? 'opacity-45' : ''
      return (
        <li key={r.key}>
          {onPick ? (
            <button
              type="button"
              aria-pressed={active === r.key}
              onClick={() => onPick(r.key)}
              className={`block w-full text-left px-2 py-1.5 rounded-lg hover:bg-white/5 transition ${dim}`}
            >
              {body}
            </button>
          ) : (
            <div className="px-2 py-1.5">{body}</div>
          )}
        </li>
      )
    })}
  </ul>
)

const TONES = {
  pos: 'bg-pos/15 text-[#5fdcb2]',
  neg: 'bg-neg/15 text-[#ff9d8d]',
  warn: 'bg-warn/15 text-[#f7c873]',
  accent: 'bg-accent/22 text-accent-soft',
  plain: 'bg-white/8 text-soft'
}
export type Tone = keyof typeof TONES

export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode }> = ({ tone = 'plain', children }) => (
  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[0.8125rem] font-medium whitespace-nowrap ${TONES[tone]}`}>
    {children}
  </span>
)

export const SentimentBadge: React.FC<{ label?: string }> = ({ label }) => {
  const l = (label || 'neutral').toLowerCase()
  return <Badge tone={l === 'positive' ? 'pos' : l === 'negative' ? 'neg' : 'plain'}>{pretty(l)}</Badge>
}

export const ModelStatus: React.FC<{ status: string; f1?: number }> = ({ status, f1 }) => {
  if (status === 'training') return <Badge tone="warn">Training</Badge>
  if (status === 'failed') return <Badge tone="neg">Failed</Badge>
  if (status === 'deployed') return <Badge tone="pos">Deployed</Badge>
  if (f1 !== undefined && f1 < TARGET_F1) return <Badge tone="neg">Below target</Badge>
  return <Badge tone={status === 'archived' ? 'plain' : 'accent'}>{pretty(status)}</Badge>
}

/** Segmented switch whose thumb slides to the chosen option. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState({ x: 0, w: 0 })
  const shape = options.map((o) => o.label).join('|')

  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const measure = () => {
      const el = root.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (el) setThumb({ x: el.offsetLeft, w: el.offsetWidth })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(root)
    return () => ro.disconnect()
  }, [value, shape])

  return (
    <div ref={ref} role="group" aria-label={label} className="relative inline-flex max-w-full overflow-x-auto p-1 rounded-[11px] bg-black/30">
      <span
        aria-hidden
        className="absolute left-0 top-1 bottom-1 rounded-lg bg-accent transition-[transform,width] duration-300 ease-out-expo motion-reduce:transition-none"
        style={{ width: thumb.w, transform: `translateX(${thumb.x}px)` }}
      />
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
            o.value === value ? 'text-white' : 'text-muted hover:text-fg'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Customer text with the entities the model found marked in place. */
export const Voice: React.FC<{ text: string; entities?: { text: string; label: string }[]; className?: string }> = ({
  text,
  entities = [],
  className = ''
}) => {
  const parts: React.ReactNode[] = []
  let cursor = 0
  entities
    .map((e) => ({ ...e, at: text.indexOf(e.text) }))
    .filter((e) => e.text && e.at >= 0)
    .sort((a, b) => a.at - b.at)
    .forEach((e, i) => {
      const at = text.indexOf(e.text, cursor)
      if (at < 0) return
      parts.push(text.slice(cursor, at))
      parts.push(
        <mark key={i} className="entity" title={pretty(e.label.toLowerCase())} style={{ animationDelay: `${120 + Math.min(i, 5) * 90}ms` }}>
          {e.text}
        </mark>
      )
      cursor = at + e.text.length
    })
  parts.push(text.slice(cursor))
  return <span className={`font-voice leading-relaxed ${className}`}>{parts}</span>
}

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode; className?: string }> = ({
  label,
  hint,
  children,
  className = ''
}) => (
  <label className={`flex flex-col gap-1.5 min-w-0 ${className}`}>
    <span className="font-medium text-soft">{label}</span>
    {children}
    {hint && <span className="text-[0.8125rem] text-muted">{hint}</span>}
  </label>
)

export const Empty: React.FC<{ title: string; children?: React.ReactNode; action?: React.ReactNode }> = ({
  title,
  children,
  action
}) => (
  <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12">
    <svg width="76" height="44" viewBox="0 0 76 44" aria-hidden className="mb-5 text-accent-soft">
      <g fill="currentColor">
        <rect width="22" height="6" opacity=".55" /><rect x="27" width="12" height="6" opacity=".35" /><rect x="44" width="30" height="6" opacity=".2" />
        <rect y="13" width="14" height="6" opacity=".35" /><rect x="19" y="13" width="28" height="6" opacity=".6" /><rect x="52" y="13" width="16" height="6" opacity=".25" />
        <rect y="26" width="30" height="6" opacity=".2" /><rect x="35" y="26" width="18" height="6" opacity=".4" />
        <rect y="39" width="18" height="5" opacity=".15" />
      </g>
    </svg>
    <p className="text-base font-semibold text-fg">{title}</p>
    {children && <p className="mt-1.5 max-w-[46ch] text-muted">{children}</p>}
    {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
  </div>
)

export const SkeletonRows: React.FC<{ rows?: number; className?: string }> = ({ rows = 5, className = '' }) => (
  <div role="status" aria-label="Loading" className={`flex flex-col gap-4 ${className}`}>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="skeleton h-5" style={{ width: `${[96, 82, 90, 68, 87][i % 5]}%` }} />
    ))}
  </div>
)

export const PageSkeleton: React.FC = () => (
  <div className="flex flex-col gap-6" role="status" aria-label="Loading page">
    <div className="skeleton h-44" />
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="skeleton h-72" />
      <div className="skeleton h-72" />
    </div>
  </div>
)

/** Native dialog: focus trap, Escape and backdrop click come with it. */
export const Modal: React.FC<{
  title: React.ReactNode
  subtitle?: React.ReactNode
  onClose: () => void
  children: React.ReactNode
  width?: string
}> = ({ title, subtitle, onClose, children, width = 'max-w-md' }) => {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      className={`sheet w-[calc(100%-2rem)] ${width} max-h-[85dvh] rounded-2xl bg-panel shadow-[0_40px_80px_-30px_rgb(0_0_0/0.95)]`}
    >
      <div className="flex flex-col max-h-[85dvh]">
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{title}</h2>
            {subtitle && <p className="text-muted">{subtitle}</p>}
          </div>
          <button type="button" className="btn-icon -mr-2" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
