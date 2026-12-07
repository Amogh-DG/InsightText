import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Upload } from 'lucide-react'
import { api } from '../api/client'
import { DocumentField, type FieldGroup } from '../components/DocumentField'
import { TrendChart } from '../components/TrendChart'
import { Badge, Band, Bars, CountUp, Empty, PageSkeleton, Panel, Segmented, Voice } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { pretty, SENTIMENT_COLORS, SERIES_COLORS, TARGET_F1 } from '../lib/format'

type SortKey = 'sentiment' | 'label' | 'topic'

const signed = (v?: number | null) => `${(v ?? 0) > 0 ? '+' : ''}${v ?? 0}%`
const deltaTone = (v?: number | null) => ((v ?? 0) > 0 ? 'text-[#5fdcb2]' : (v ?? 0) < 0 ? 'text-[#ff9d8d]' : 'text-muted')

export const Dashboard: React.FC = () => {
  const navigate = useNavigate()
  const { hasRole } = useAuth()
  const [sortBy, setSortBy] = useState<SortKey>('sentiment')

  const { data: summary, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboardSummary'],
    queryFn: () => api.reports.summary(),
    refetchInterval: 10000
  })

  if (isLoading) return <PageSkeleton />

  if (isError && !summary) {
    return (
      <Empty
        title="The dashboard could not load"
        action={
          <button type="button" className="btn btn-primary" onClick={() => refetch()}>
            Try again
          </button>
        }
      >
        The server did not answer. Check that the backend is running.
      </Empty>
    )
  }

  if (!summary || (summary.datasets_count === 0 && summary.documents_processed === 0)) {
    return (
      <div className="panel flex-1 flex">
        <Empty
          title="Upload your first dataset"
          action={
            <>
              {hasRole('analyst', 'data_scientist') && (
                <button type="button" onClick={() => navigate('/datasets/upload')} className="btn btn-primary">
                  <Upload size={17} /> Upload dataset
                </button>
              )}
              <button type="button" onClick={() => navigate('/datasets')} className="btn btn-quiet">
                Open datasets
              </button>
            </>
          }
        >
          Add customer feedback as CSV, XLSX or JSON to see sentiment, topics and trend forecasts here.
        </Empty>
      </div>
    )
  }

  const labels = Object.entries(summary.label_distribution || {}) as [string, number][]
  const topics = (summary.topic_sizes || []) as { name: string; percentage: number; count: number }[]
  const sentiment = summary.sentiment_distribution || {}

  const groupings: Record<SortKey, FieldGroup[]> = {
    sentiment: ['Negative', 'Neutral', 'Positive']
      .filter((k) => sentiment[k] != null)
      .map((k) => ({ key: k, label: k, share: sentiment[k], color: SENTIMENT_COLORS[k] })),
    label: labels.slice(0, 6).map(([k, v], i) => ({ key: k, label: k, share: v, color: SERIES_COLORS[i] })),
    topic: topics.slice(0, 6).map((t, i) => ({ key: t.name, label: t.name, share: t.percentage, color: SERIES_COLORS[i] }))
  }
  const options = (
    [
      { value: 'sentiment', label: 'Sentiment' },
      { value: 'label', label: 'Label' },
      { value: 'topic', label: 'Topic' }
    ] as { value: SortKey; label: string }[]
  ).filter((o) => groupings[o.value].length > 0)
  const shown = groupings[sortBy].length ? sortBy : options[0]?.value

  const f1 = summary.deployed_model_f1
  const lowConfidence = summary.recent_low_confidence || []

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 mb-6">
          <p className="flex items-baseline gap-3 flex-wrap">
            <span className="text-5xl sm:text-6xl font-bold tracking-tight leading-none">
              <CountUp value={summary.documents_processed || 0} />
            </span>
            <span className="text-lg text-accent-soft">documents processed</span>
          </p>
          {options.length > 1 && (
            <div className="flex items-center gap-3">
              <span className="text-accent-soft">Sort by</span>
              <Segmented label="Sort documents by" options={options} value={shown} onChange={setSortBy} />
            </div>
          )}
        </div>

        {shown ? (
          <DocumentField
            total={summary.documents_processed}
            groups={groupings[shown]}
            height={220}
            label={`Documents by ${shown}`}
          />
        ) : (
          <p className="py-10 text-accent-soft">
            Run a{' '}
            <Link to="/analysis" className="underline underline-offset-4 text-fg">
              semantic analysis
            </Link>{' '}
            to sort these documents by sentiment and topic.
          </p>
        )}

        <dl className="mt-6 pt-5 border-t border-band-line grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
          <div>
            <dt className="text-accent-soft">New documents, 7 days</dt>
            <dd className={`num mt-0.5 text-xl font-semibold ${deltaTone(summary.documents_delta_pct)}`}>
              {signed(summary.documents_delta_pct)}
            </dd>
          </div>
          <div>
            <dt className="text-accent-soft">Datasets</dt>
            <dd className="mt-0.5 text-xl font-semibold">
              <CountUp value={summary.datasets_count || 0} />{' '}
              <span className="text-sm font-normal text-muted">{summary.datasets_added_this_month ?? 0} this month</span>
            </dd>
          </div>
          <div>
            <dt className="text-accent-soft">Model F1</dt>
            <dd className="mt-0.5 text-xl font-semibold">
              {f1 != null ? <CountUp value={f1} decimals={2} /> : 'None yet'}{' '}
              {f1 != null && (
                <span className={`text-sm font-normal ${f1 >= TARGET_F1 ? 'text-[#5fdcb2]' : 'text-[#ff9d8d]'}`}>
                  target {TARGET_F1} {f1 >= TARGET_F1 ? 'met' : 'not met'}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-accent-soft">Predictions today</dt>
            <dd className="mt-0.5 text-xl font-semibold">
              <CountUp value={summary.predictions_today || 0} />{' '}
              <span className={`text-sm font-normal ${deltaTone(summary.predictions_today_delta_pct)}`}>
                {signed(summary.predictions_today_delta_pct)} vs yesterday
              </span>
            </dd>
          </div>
        </dl>
      </Band>

      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
        <Panel title="Negative sentiment over time">
          <TrendChart points={summary.trend_points || []} height={290} />
        </Panel>
        <Panel title="Largest topics">
          {topics.length ? (
            <Bars
              max={topics[0].percentage}
              rows={topics.map((t) => ({
                key: t.name,
                label: t.name,
                value: t.percentage,
                note: `${t.count.toLocaleString()} documents`
              }))}
            />
          ) : (
            <Empty title="No topics yet">Run an analysis with topics switched on.</Empty>
          )}
        </Panel>
      </div>

      <div className="grid xl:grid-cols-[1fr_1.6fr] gap-5 flex-1">
        <Panel title="Labels">
          {labels.length ? (
            <Bars max={labels[0][1]} rows={labels.map(([k, v]) => ({ key: k, label: k, value: v }))} />
          ) : (
            <Empty title="No labels yet">Upload a dataset with a label column.</Empty>
          )}
        </Panel>
        <Panel
          title="Messages the analysis was unsure about"
          aside={
            hasRole('reviewer', 'analyst', 'data_scientist') && (
              <Link to="/review" className="group inline-flex items-center gap-1.5 font-medium text-accent-soft hover:text-fg">
                Open review
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            )
          }
        >
          {lowConfidence.length ? (
            <ul className="divide-y divide-line/70 -my-1">
              {lowConfidence.map((item: any) => (
                <li key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-x-5 gap-y-2">
                  <Voice text={item.text} className="flex-1 min-w-0 text-[0.9375rem] text-fg" />
                  <span className="flex items-center gap-3 shrink-0 sm:w-44 sm:justify-end">
                    <Badge>{pretty(item.predicted)}</Badge>
                    <span className="num w-12 text-right font-semibold text-warn">{Math.round(item.confidence)}%</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nothing uncertain">Every analyzed message scored above the confidence threshold.</Empty>
          )}
        </Panel>
      </div>
    </div>
  )
}
