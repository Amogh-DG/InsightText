import React, { useMemo } from 'react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { formatDate, prefersReducedMotion } from '../lib/format'

type Point = { date: string; actual: number | null; forecast: number | null; is_forecast: boolean }

const WINDOW = 7
const pct = (v?: number | null) => `${Math.round((v ?? 0) * 100)}%`
const TICK = { fill: '#98a3ba', fontSize: 12 }
const ACTIVE_DOT = { r: 5, stroke: '#161b28', strokeWidth: 2 }

const TrendTooltip: React.FC<any> = ({ active, payload }) => {
  const p = active && payload?.[0]?.payload
  if (!p) return null
  return (
    <div className="px-3 py-2 rounded-lg bg-raised shadow-[0_14px_30px_-12px_rgb(0_0_0/0.9)]">
      <div className="text-muted text-[0.8125rem]">{formatDate(p.date)}</div>
      {p.is_forecast ? (
        <div className="num font-semibold">{pct(p.forecast)} forecast</div>
      ) : (
        <>
          <div className="num font-semibold">{pct(p.average)} average</div>
          <div className="num text-soft">{pct(p.actual)} that day</div>
        </>
      )}
    </div>
  )
}

/** Share of negative documents: noisy daily values behind, their running average in front. */
export const TrendChart: React.FC<{ points: Point[]; height?: number; history?: number }> = ({
  points,
  height = 260,
  history = 45
}) => {
  const { rows, splitDate } = useMemo(() => {
    const past = points.filter((p) => !p.is_forecast)
    const future = points.filter((p) => p.is_forecast)
    const averaged = past.map((p, i) => {
      const slice = past.slice(Math.max(0, i - WINDOW + 1), i + 1)
      return { ...p, forecast: null, average: slice.reduce((a, s) => a + (s.actual ?? 0), 0) / slice.length }
    })
    return { rows: [...averaged.slice(-history), ...future], splitDate: past[past.length - 1]?.date }
  }, [points, history])

  const animate = !prefersReducedMotion()

  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={rows} margin={{ top: 12, right: 8, bottom: 0, left: -14 }}>
            <CartesianGrid vertical={false} stroke="#283044" />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => formatDate(d, false)}
              minTickGap={46}
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: '#283044' }}
            />
            <YAxis
              domain={[0, 1]}
              ticks={[0, 0.25, 0.5, 0.75, 1]}
              tickFormatter={pct}
              tick={TICK}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<TrendTooltip />} cursor={{ stroke: '#98a3ba', strokeWidth: 1 }} />
            <Area
              type="monotone"
              dataKey="actual"
              stroke="#f0705c"
              strokeOpacity={0.35}
              strokeWidth={1}
              fill="#f0705c"
              fillOpacity={0.09}
              dot={false}
              activeDot={false}
              isAnimationActive={animate}
              animationDuration={700}
            />
            <Line
              type="monotone"
              dataKey="average"
              stroke="#f0705c"
              strokeWidth={2.5}
              dot={false}
              activeDot={ACTIVE_DOT}
              isAnimationActive={animate}
              animationDuration={900}
            />
            <Line
              type="monotone"
              dataKey="forecast"
              stroke="#f0b24a"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
              activeDot={ACTIVE_DOT}
              isAnimationActive={false}
            />
            {splitDate && <ReferenceLine x={splitDate} stroke="#98a3ba" strokeDasharray="2 4" />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted">
        <li className="flex items-center gap-2">
          <span className="w-4 h-0.5 bg-neg" />
          Average of the last {WINDOW} days with data
        </li>
        <li className="flex items-center gap-2">
          <span className="w-4 h-2 bg-neg/30" />
          Single day
        </li>
        <li className="flex items-center gap-2">
          <span className="w-4 border-t-2 border-dashed border-warn" />
          Forecast
        </li>
      </ul>
    </div>
  )
}
