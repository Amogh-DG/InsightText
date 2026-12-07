import React, { useMemo, useState } from 'react'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Download, FileText } from 'lucide-react'
import { api } from '../api/client'
import { TrendChart } from '../components/TrendChart'
import { useToast } from '../components/Toast'
import { Band, Bars, Empty, Panel, Segmented, SkeletonRows } from '../components/ui'
import { SENTIMENT_COLORS } from '../lib/format'

const RANGES = [
  { value: 'all', label: 'All time' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' }
]

export const Reports: React.FC = () => {
  const toast = useToast()
  const [pickedId, setPickedId] = useState('')
  const [range, setRange] = useState('all')

  const { data: datasets } = useQuery({ queryKey: ['datasets'], queryFn: () => api.datasets.list() })
  const datasetId: string = pickedId || datasets?.[0]?.id || ''
  const dataset = datasets?.find((d: any) => d.id === datasetId)

  const { startDate, endDate } = useMemo(() => {
    if (range === 'all') return { startDate: undefined, endDate: undefined }
    const now = Date.now()
    return { startDate: new Date(now - Number(range) * 86400000).toISOString(), endDate: new Date(now).toISOString() }
  }, [range])

  const { data: summary, isLoading } = useQuery({
    queryKey: ['reportsSummary', datasetId, range],
    queryFn: () => api.reports.summary(datasetId || undefined, startDate, endDate),
    enabled: !!datasets,
    placeholderData: keepPreviousData
  })

  const download = useMutation({
    mutationFn: async (format: 'csv' | 'html') => {
      const blob = await api.reports.download(format, datasetId || undefined, startDate, endDate)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `insighttext_${format === 'csv' ? 'data' : 'report'}_${dataset?.name || 'all'}.${format}`.replace(/\s+/g, '_')
      a.click()
      URL.revokeObjectURL(url)
    },
    onSuccess: (_, format) => toast(format === 'csv' ? 'CSV downloaded' : 'Report downloaded'),
    onError: (err: any) => toast(err?.message || 'The export failed', 'error')
  })

  const topics = (summary?.topic_sizes || []) as { name: string; percentage: number; count: number }[]
  const labels = Object.entries(summary?.label_distribution || {}) as [string, number][]
  const sentiment = summary?.sentiment_distribution || {}
  const sentimentRows = ['Negative', 'Neutral', 'Positive'].filter((k) => sentiment[k] != null)
  const findings: string[] = summary?.key_findings || []

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <select
              aria-label="Dataset"
              value={datasetId}
              onChange={(e) => setPickedId(e.target.value)}
              className="field w-auto! max-w-full font-semibold"
            >
              {(datasets || []).map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <Segmented label="Added within" value={range} onChange={setRange} options={RANGES} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => download.mutate('csv')} disabled={download.isPending} className="btn btn-quiet">
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => download.mutate('html')} disabled={download.isPending} className="btn btn-primary">
              <FileText size={16} /> Export report
            </button>
          </div>
        </div>

        <div className="mt-8 grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-x-14 gap-y-6 items-start">
          {isLoading || !findings.length ? (
            <SkeletonRows rows={4} />
          ) : (
            <div key={`${datasetId}-${range}`} className="swap-in">
              <p className="text-2xl sm:text-3xl leading-snug font-semibold tracking-tight text-balance max-w-[34ch]">{findings[0]}</p>
            </div>
          )}
          {findings.length > 1 && (
            <ul className="flex flex-col gap-4 text-base text-accent-soft">
              {findings.slice(1).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
        </div>
      </Band>

      <Panel title="Negative sentiment over time">
        {dataset && !dataset.time_column ? (
          <Empty title="No dates in this dataset">Import it with a time column to see a trend and forecast.</Empty>
        ) : (
          <TrendChart points={summary?.trend_points || []} height={270} history={60} />
        )}
      </Panel>

      <div className="grid lg:grid-cols-2 xl:grid-cols-3 gap-5 flex-1">
        <Panel title="Sentiment">
          {sentimentRows.length ? (
            <Bars rows={sentimentRows.map((k) => ({ key: k, label: k, value: sentiment[k], color: SENTIMENT_COLORS[k] }))} />
          ) : (
            <Empty title="No sentiment in this range" />
          )}
        </Panel>
        <Panel title="Labels">
          {labels.length ? (
            <Bars max={labels[0][1]} rows={labels.map(([k, v]) => ({ key: k, label: k, value: v }))} />
          ) : (
            <Empty title="No labels in this range" />
          )}
        </Panel>
        <Panel title="Top topics" className="lg:col-span-2 xl:col-span-1">
          {topics.length ? (
            <Bars
              max={topics[0].percentage}
              rows={topics.map((t) => ({ key: t.name, label: t.name, value: t.percentage, note: `${t.count} documents` }))}
            />
          ) : (
            <Empty title="No topics found">Run an analysis with topics switched on.</Empty>
          )}
        </Panel>
      </div>
    </div>
  )
}
