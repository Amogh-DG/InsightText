import React, { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../lib/format'

export type FieldGroup = { key: string; label: string; share: number; color: string; note?: string }

type Mark = { x: number; y: number; w: number; color: string; group: number }
type Layout = { marks: Mark[]; unit: number; blocks: { x: number; w: number }[] }

const MAX_MARKS = 1200
const RAW_COLOR = '#7383bd'
const GAP = 22

const seeded = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

const wordRand = seeded(7)
const WORDS = Array.from({ length: MAX_MARKS }, () => 1.1 + wordRand() * 2.9)

// Sets marks like lines of text inside each block, shrinking until every block fits.
function typeset(counts: number[], colors: string[], W: number, H: number): Layout {
  const total = counts.reduce((a, b) => a + b, 0)
  const minW = Math.max(8, Math.min(46, W / counts.length - GAP))
  const usable = W - GAP * (counts.length - 1)
  const small = counts.map((c) => (c / total) * usable < minW)
  const free = usable - small.filter(Boolean).length * minW
  const bigTotal = counts.reduce((a, c, i) => a + (small[i] ? 0 : c), 0) || 1
  let bx = 0
  const blocks = counts.map((c, i) => {
    const w = small[i] ? minW : (c / bigTotal) * free
    const b = { x: bx, w }
    bx += w + GAP
    return b
  })

  const order = Array.from({ length: total }, (_, i) => i)
  const rand = seeded(counts.length * 97 + counts[0])
  for (let i = total - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }

  const place = (u: number) => {
    const marks: Mark[] = new Array(total)
    let n = 0
    let fits = true
    counts.forEach((count, g) => {
      let x = 0
      let y = 0
      for (let k = 0; k < count; k++) {
        const id = order[n++]
        const w = Math.min(WORDS[id] * u, blocks[g].w)
        if (x > 0 && x + w > blocks[g].w) {
          x = 0
          y += u * 2
        }
        marks[id] = { x: blocks[g].x + x, y, w, color: colors[g], group: g }
        x += w + u * 0.75
      }
      if (y + u > H) fits = false
    })
    return { marks, fits }
  }

  let lo = 0.8
  let hi = 9
  for (let i = 0; i < 11; i++) {
    const mid = (lo + hi) / 2
    if (place(mid).fits) lo = mid
    else hi = mid
  }
  return { marks: place(lo).marks, unit: lo, blocks }
}

const toCounts = (groups: FieldGroup[], total: number) => {
  const sum = groups.reduce((a, g) => a + g.share, 0) || 1
  const counts = groups.map((g) => Math.max(1, Math.round((g.share / sum) * total)))
  const widest = counts.indexOf(Math.max(...counts))
  counts[widest] += total - counts.reduce((a, b) => a + b, 0)
  return counts
}

/**
 * The corpus drawn as a page of text. It opens as one unsorted paragraph, then
 * every mark travels to its group; changing `groups` re-sorts the same marks.
 * The frame loop only runs while something is moving.
 */
export const DocumentField: React.FC<{
  total: number
  groups: FieldGroup[]
  height?: number
  active?: string | null
  onPick?: (key: string) => void
  label: string
}> = ({ total, groups, height = 200, active = null, onPick, label }) => {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState<string | null>(null)
  const anim = useRef({
    from: null as Layout | null,
    to: null as Layout | null,
    start: 0,
    raf: 0,
    alpha: [] as number[],
    focus: -1,
    width: 0
  })

  const visible = groups.filter((g) => g.share > 0)
  const signature = visible.map((g) => `${g.key}:${g.share}:${g.color}`).join('|')
  const marksTotal = Math.max(visible.length * 2, Math.min(MAX_MARKS, total))
  const focusKey = hover ?? active
  const focusIndex = visible.findIndex((g) => g.key === focusKey)

  const draw = useRef<(now: number) => void>(() => {})
  draw.current = (now: number) => {
    const a = anim.current
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx || !a.to || !a.width) return
    const reduced = prefersReducedMotion()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, a.width, height)

    let moving = false
    a.to.blocks.forEach((_, g) => {
      const goal = a.focus < 0 || a.focus === g ? 1 : 0.2
      const cur = a.alpha[g] ?? 1
      const next = reduced || Math.abs(goal - cur) < 0.02 ? goal : cur + (goal - cur) * 0.22
      a.alpha[g] = next
      if (next !== goal) moving = true
    })

    const elapsed = now - a.start
    const { from, to } = a
    to.marks.forEach((m, i) => {
      const f = from?.marks[i]
      const delay = f ? (f.x / a.width) * 380 + (i % 9) * 14 : 0
      const p = !f || reduced ? 1 : Math.min(1, Math.max(0, (elapsed - delay) / 760))
      if (p < 1) moving = true
      const e = p < 0.5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2
      const x = f ? f.x + (m.x - f.x) * e : m.x
      const y = f ? f.y + (m.y - f.y) * e : m.y
      const w = f ? f.w + (m.w - f.w) * e : m.w
      const unit = from ? from.unit + (to.unit - from.unit) * e : to.unit
      ctx.globalAlpha = a.alpha[m.group]
      ctx.fillStyle = f && p < 0.35 ? f.color : m.color
      ctx.fillRect(x, y, w, unit)
    })
    ctx.globalAlpha = 1
    a.raf = moving ? requestAnimationFrame((t) => draw.current(t)) : 0
  }

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    ro.observe(el)
    const a = anim.current
    return () => {
      ro.disconnect()
      cancelAnimationFrame(a.raf)
      a.raf = 0
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !width || !visible.length) return
    const a = anim.current
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const resized = a.width !== width
    if (resized) {
      canvas.width = width * dpr
      canvas.height = height * dpr
    }
    const first = !a.to
    const next = typeset(toCounts(visible, marksTotal), visible.map((g) => g.color), width, height)
    if (first) a.from = typeset([marksTotal], [RAW_COLOR], width, height)
    else a.from = resized || a.to!.marks.length !== next.marks.length ? null : a.to
    a.to = next
    a.width = width
    a.alpha = next.blocks.map(() => 1)
    a.start = performance.now() + (first ? 260 : 0)
    cancelAnimationFrame(a.raf)
    draw.current(performance.now())
  }, [signature, marksTotal, width, height])

  useEffect(() => {
    const a = anim.current
    a.focus = focusIndex
    if (!a.raf && a.to) a.raf = requestAnimationFrame((t) => draw.current(t))
  }, [focusIndex])

  const groupAt = (e: React.MouseEvent) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    const i = anim.current.to?.blocks.findIndex((b) => x >= b.x - GAP / 2 && x <= b.x + b.w + GAP / 2) ?? -1
    return visible[i]?.key ?? null
  }

  return (
    <div className="min-w-0">
      <div ref={wrapRef} style={{ height }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${label}: ${visible.map((g) => `${g.label} ${g.note ?? `${g.share}%`}`).join(', ')}`}
          style={{ width: '100%', height, cursor: onPick ? 'pointer' : 'default' }}
          onMouseMove={(e) => setHover(groupAt(e))}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => {
            const key = groupAt(e)
            if (key) onPick?.(key)
          }}
        />
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
        {groups.map((g) => {
          const body = (
            <>
              <span className="w-4 h-2 shrink-0" style={{ backgroundColor: g.color }} />
              <span className="text-soft">{g.label}</span>
              <span className="num font-semibold text-fg">{g.note ?? `${g.share}%`}</span>
            </>
          )
          const cls = `flex items-center gap-2 py-1 transition-opacity ${focusKey && focusKey !== g.key ? 'opacity-45' : ''}`
          return (
            <li key={g.key} onMouseEnter={() => setHover(g.key)} onMouseLeave={() => setHover(null)}>
              {onPick ? (
                <button type="button" aria-pressed={active === g.key} onClick={() => onPick(g.key)} className={cls}>
                  {body}
                </button>
              ) : (
                <span className={cls}>{body}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
