import React, { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Play } from 'lucide-react'
import { api } from '../api/client'
import { DocumentField } from '../components/DocumentField'
import { useToast } from '../components/Toast'
import { Band, Bars, Empty, Field, Panel, Segmented, SentimentBadge, SkeletonRows, Voice } from '../components/ui'
import { pretty, SENTIMENT_COLORS } from '../lib/format'

type TypeKey = 'sentiment' | 'entities' | 'intent' | 'topics'
type Tab = 'results' | 'topics' | 'entities'

const PAGE = 12

export const SemanticAnalysis: React.FC = () => {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState<Tab>('results')
  const [sentiment, setSentiment] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE)
  const [types, setTypes] = useState<Record<TypeKey, boolean>>({
    sentiment: true,
    entities: true,
    intent: true,
    topics: false
  })

  const { data: datasets } = useQuery({ queryKey: ['datasets'], queryFn: () => api.datasets.list() })
  const datasetId: string = params.get('dataset') || datasets?.[0]?.id || ''

  const { data: results, isLoading: resultsLoading } = useQuery({
    queryKey: ['analysisResults', datasetId],
    queryFn: () => api.analysis.results(datasetId),
    enabled: !!datasetId
  })
  const { data: summary } = useQuery({
    queryKey: ['analysisSummary', datasetId],
    queryFn: () => api.analysis.summary(datasetId),
    enabled: !!datasetId
  })
  const { data: topics } = useQuery({
    queryKey: ['analysisTopics', datasetId],
    queryFn: () => api.analysis.topics(datasetId),
    enabled: !!datasetId
  })

  const runMutation = useMutation({
    mutationFn: () =>
      api.analysis.run({
        dataset_id: datasetId,
        analysis_types: (Object.keys(types) as TypeKey[]).filter((k) => types[k]),
        num_topics: 4
      }),
    onSuccess: () => {
      toast('Analysis started. Results refresh in a moment.')
      setTimeout(() => {
        for (const key of ['analysisResults', 'analysisSummary', 'analysisTopics']) {
          queryClient.invalidateQueries({ queryKey: [key, datasetId] })
        }
      }, 1500)
    },
    onError: (err: any) => toast(err?.message || 'The analysis could not start', 'error')
  })

  const entityGroups = useMemo(() => {
    const byLabel = new Map<string, Map<string, number>>()
    for (const r of results || []) {
      for (const e of r.entities || []) {
        const group = byLabel.get(e.label) || new Map<string, number>()
        group.set(e.text, (group.get(e.text) || 0) + 1)
        byLabel.set(e.label, group)
      }
    }
    return [...byLabel.entries()]
      .map(([label, m]) => ({ label, items: [...m.entries()].sort((a, b) => b[1] - a[1]) }))
      .sort((a, b) => b.items.length - a.items.length)
  }, [results])

  const shares = summary?.sentiment_summary || {}
  const analyzed = summary?.total_analyzed || 0
  const filtered = (results || []).filter((r: any) => !sentiment || r.sentiment_label.toLowerCase() === sentiment.toLowerCase())
  const intents = Object.entries(summary?.top_intents || {}) as [string, number][]
  const sortedTopics = [...(topics || [])].sort((a: any, b: any) => b.size - a.size)

  const pickSentiment = (key: string) => {
    setSentiment((prev) => (prev === key ? null : key))
    setActiveTab('results')
    setVisible(PAGE)
  }

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <Field label="Dataset" className="w-full sm:w-64">
            <select
              value={datasetId}
              onChange={(e) => {
                setParams({ dataset: e.target.value }, { replace: true })
                setSentiment(null)
                setVisible(PAGE)
              }}
              className="field"
            >
              {(datasets || []).map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <fieldset className="flex-1 min-w-fit">
            <legend className="mb-1.5 font-medium text-soft">Look for</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(types) as TypeKey[]).map((k) => (
                <label
                  key={k}
                  className={`flex items-center gap-2 h-10 px-3 rounded-[10px] cursor-pointer select-none font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-accent-soft ${
                    types[k] ? 'bg-accent/30 text-fg' : 'bg-black/25 text-muted hover:text-fg'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={types[k]}
                    onChange={() => setTypes((prev) => ({ ...prev, [k]: !prev[k] }))}
                  />
                  <Check size={15} className={`transition-transform ${types[k] ? 'scale-100' : 'scale-0'}`} />
                  {pretty(k)}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            onClick={() => runMutation.mutate()}
            disabled={runMutation.isPending || !datasetId || !Object.values(types).some(Boolean)}
            className="btn btn-primary"
          >
            <Play size={16} /> {runMutation.isPending ? 'Starting...' : 'Run analysis'}
          </button>
        </div>

        {analyzed > 0 && (
          <div className="mt-7">
            <DocumentField
              total={analyzed}
              height={130}
              active={sentiment}
              onPick={pickSentiment}
              label="Analyzed documents by sentiment"
              groups={['Negative', 'Neutral', 'Positive'].map((k) => ({
                key: k,
                label: k,
                share: shares[k] ?? 0,
                color: SENTIMENT_COLORS[k]
              }))}
            />
          </div>
        )}
      </Band>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_20rem] gap-5 flex-1">
        <Panel
          title={
            <Segmented<Tab>
              label="View"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'results', label: 'Messages' },
                { value: 'topics', label: 'Topics' },
                { value: 'entities', label: 'Entities' }
              ]}
            />
          }
          aside={
            activeTab === 'results' && sentiment ? (
              <button type="button" className="font-medium text-accent-soft hover:text-fg" onClick={() => setSentiment(null)}>
                Show all, not only {sentiment.toLowerCase()}
              </button>
            ) : undefined
          }
        >
          {resultsLoading ? (
            <SkeletonRows rows={9} />
          ) : (results || []).length === 0 ? (
            <Empty title="Not analyzed yet">Choose what to look for, then run the analysis on this dataset.</Empty>
          ) : activeTab === 'results' ? (
            filtered.length === 0 ? (
              <Empty title={`No ${sentiment?.toLowerCase()} messages among the first ${results!.length}`} />
            ) : (
              <>
                <ul key={sentiment || 'all'} className="swap-in divide-y divide-line/60">
                  {filtered.slice(0, visible).map((r: any) => (
                    <li key={r.id} className="py-3.5 flex flex-col md:flex-row md:items-center gap-x-6 gap-y-2">
                      <Voice text={r.text} entities={r.entities} className="flex-1 min-w-0 text-base" />
                      <span className="flex items-center gap-3 shrink-0 md:w-64 md:justify-end">
                        <span className="text-soft">{pretty(r.intent || 'other')}</span>
                        <SentimentBadge label={r.sentiment_label} />
                        <span className="num w-10 text-right text-muted" title="Sentiment confidence">
                          {r.sentiment_score != null ? `${Math.round(r.sentiment_score * 100)}%` : ''}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                {filtered.length > visible && (
                  <button type="button" className="btn btn-quiet mt-4 self-center" onClick={() => setVisible((v) => v + PAGE)}>
                    Show more
                  </button>
                )}
              </>
            )
          ) : activeTab === 'topics' ? (
            sortedTopics.length === 0 ? (
              <Empty title="No topics found yet">Switch on Topics above and run the analysis.</Empty>
            ) : (
              <ul className="swap-in divide-y divide-line/60">
                {sortedTopics.map((t: any) => (
                  <li key={t.id} className="py-4 grid sm:grid-cols-[minmax(0,1fr)_14rem] items-center gap-x-8 gap-y-3">
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      {(t.keywords || []).map((k: string, i: number) => (
                        <span key={k} className={i === 0 ? 'text-xl font-bold' : i < 3 ? 'text-base text-soft' : 'text-muted'}>
                          {i === 0 ? pretty(k) : k}
                        </span>
                      ))}
                    </p>
                    <div className="flex items-center gap-3">
                      <span className="flex-1 h-2 rounded-r bg-white/6">
                        <span
                          className="bar-fill block bg-[#6a83ff]"
                          style={{ width: `${(t.size / sortedTopics[0].size) * 100}%` }}
                        />
                      </span>
                      <span className="num w-20 text-right">{t.size.toLocaleString()} docs</span>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : entityGroups.length === 0 ? (
            <Empty title="No entities found">None of these messages mention a name, place, date or amount.</Empty>
          ) : (
            <dl className="swap-in divide-y divide-line/60">
              {entityGroups.map((g) => (
                <div key={g.label} className="py-4 grid sm:grid-cols-[8rem_minmax(0,1fr)] gap-x-6 gap-y-2">
                  <dt className="text-muted">{pretty(g.label.toLowerCase())}</dt>
                  <dd className="flex flex-wrap gap-x-5 gap-y-1.5">
                    {g.items.slice(0, 24).map(([text, n]) => (
                      <span key={text} className="font-voice text-base">
                        {text}
                        {n > 1 && <span className="num font-sans text-[0.8125rem] text-accent-soft"> ×{n}</span>}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {(results || []).length >= 50 && activeTab !== 'topics' && (
            <p className="mt-auto pt-4 text-[0.8125rem] text-muted">From the first 50 of {analyzed.toLocaleString()} analyzed messages</p>
          )}
        </Panel>

        <div className="grid md:grid-cols-2 xl:grid-cols-1 gap-5 content-start">
          <Panel title="At a glance">
            <dl className="flex flex-col gap-3">
              {[
                ['Messages analyzed', analyzed.toLocaleString()],
                ['Mostly', analyzed ? pretty(summary?.dominant_sentiment) : 'None'],
                ['Usual intent', analyzed ? pretty(summary?.most_frequent_intent) : 'None']
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-lg font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="What people want">
            {intents.length ? (
              <Bars rows={intents.map(([k, v]) => ({ key: k, label: pretty(k), value: v }))} />
            ) : (
              <p className="text-muted">Intents appear after an analysis.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
