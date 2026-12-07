import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Sparkle } from 'lucide-react'
import { api } from '../api/client'
import { TrendChart } from '../components/TrendChart'
import { useToast } from '../components/Toast'
import { Badge, Band, Bars, CountUp, Empty, Field, Panel, Segmented, SkeletonRows, Voice } from '../components/ui'
import { pretty } from '../lib/format'

export const PredictTrends: React.FC = () => {
  const toast = useToast()
  const [params] = useSearchParams()
  const query = params.get('q')
  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single')
  const [pickedModelId, setPickedModelId] = useState('')
  const [singleText, setSingleText] = useState(query || 'Package arrived late and the box was crushed.')
  const [batchTexts, setBatchTexts] = useState(
    'Package arrived late and the box was crushed.\nCharged twice for my March subscription plan.\nApp crashes whenever I export reports.'
  )
  const [periods, setPeriods] = useState(7)
  const [picked, setPicked] = useState(0)

  const { data: models } = useQuery({ queryKey: ['models'], queryFn: () => api.models.list() })
  const modelId = pickedModelId || (models?.find((m: any) => m.status === 'deployed') || models?.[0])?.id || ''

  const { data: trend, isLoading: trendLoading } = useQuery({
    queryKey: ['trendForecast', periods],
    queryFn: () => api.predict.trend({ target: 'negative_sentiment', periods }),
    placeholderData: keepPreviousData
  })

  const predict = useMutation({
    mutationFn: (texts: string[]) => {
      const model_id = modelId || undefined
      return texts.length === 1 ? api.predict.single({ model_id, text: texts[0] }) : api.predict.batch({ model_id, texts })
    },
    onMutate: () => setPicked(0),
    onError: (err: any) => toast(err?.message || 'Prediction failed', 'error')
  })

  useEffect(() => {
    if (query) {
      setSingleText(query)
      setActiveTab('single')
    }
  }, [query])

  const texts = (activeTab === 'single' ? [singleText] : batchTexts.split('\n')).map((t) => t.trim()).filter(Boolean)
  const results: any[] = predict.data || []
  const current = results[picked]
  const future = (trend?.points || []).filter((p: any) => p.is_forecast)
  const past = (trend?.points || []).filter((p: any) => !p.is_forecast)
  const mean = (list: any[], key: string) =>
    list.length ? Math.round((list.reduce((a, p) => a + (p[key] ?? 0), 0) / list.length) * 100) : 0

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 mb-4">
          <div className="flex flex-wrap items-end gap-x-10 gap-y-3">
            <p>
              <span className="block text-accent-soft">Expected negative share, next {periods} days</span>
              <span className="text-5xl font-bold tracking-tight leading-tight">
                <CountUp value={mean(future, 'forecast')} />%
              </span>
            </p>
            <p className="pb-1.5">
              <span className="block text-accent-soft">Last 7 days with data</span>
              <span className="num text-2xl font-semibold">{mean(past.slice(-7), 'actual')}%</span>
            </p>
          </div>
          <Segmented
            label="Forecast length"
            value={periods}
            onChange={setPeriods}
            options={[7, 30, 90].map((d) => ({ value: d, label: `${d} days` }))}
          />
        </div>
        {trendLoading ? (
          <SkeletonRows rows={6} className="py-8" />
        ) : (
          <TrendChart points={trend?.points || []} height={270} history={Math.max(45, periods)} />
        )}
      </Band>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-5 flex-1">
        <Panel title="Predict a label" className="gap-1">
          <div className="flex flex-col gap-4 flex-1">
            <div>
              <Segmented
                label="Input"
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  { value: 'single', label: 'Single text' },
                  { value: 'batch', label: 'Batch' }
                ]}
              />
            </div>
            <Field label="Model">
              <select value={modelId} onChange={(e) => setPickedModelId(e.target.value)} className="field">
                {(models || []).map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.version}
                  </option>
                ))}
              </select>
            </Field>
            <textarea
              aria-label={activeTab === 'single' ? 'Text' : 'Texts, one per line'}
              value={activeTab === 'single' ? singleText : batchTexts}
              onChange={(e) => (activeTab === 'single' ? setSingleText : setBatchTexts)(e.target.value)}
              placeholder={activeTab === 'single' ? 'Paste a message' : 'One message per line'}
              className="field flex-1 min-h-36 p-4! font-voice text-base"
            />
            <button
              type="button"
              onClick={() => predict.mutate(texts)}
              disabled={predict.isPending || texts.length === 0 || !models?.length}
              className="btn btn-primary min-h-11"
            >
              <Sparkle size={16} />
              {predict.isPending ? 'Predicting...' : texts.length > 1 ? `Predict ${texts.length} messages` : 'Predict'}
            </button>
          </div>
        </Panel>

        <Panel title="Result">
          {predict.isPending ? (
            <div className="flex-1 flex items-center" role="status">
              <p className="reading font-voice text-xl leading-relaxed">{predict.variables?.join(' ')}</p>
            </div>
          ) : !current ? (
            <Empty title="No prediction yet">Run the model to see the label and the odds it gave every other label.</Empty>
          ) : (
            <div className="flex flex-col gap-6">
              {results.length > 1 && (
                <ul className="flex flex-col gap-1 -mx-2">
                  {results.map((r, i) => (
                    <li key={r.id || i}>
                      <button
                        type="button"
                        aria-pressed={i === picked}
                        onClick={() => setPicked(i)}
                        className={`w-full flex items-center gap-4 px-3 py-2.5 rounded-lg text-left transition-colors ${
                          i === picked ? 'bg-accent/18' : 'hover:bg-white/4'
                        }`}
                      >
                        <Voice text={r.text || texts[i] || ''} className="flex-1 min-w-0 truncate" />
                        <Badge tone="accent">{pretty(r.predicted_label)}</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div key={current.id || picked} className="swap-in flex flex-col gap-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <p className="text-3xl font-bold tracking-tight">{pretty(current.predicted_label)}</p>
                  <p className="text-lg text-muted">
                    <span className="num font-semibold text-fg">{Math.round(current.confidence * 100)}%</span> confident
                  </p>
                </div>
                <Bars
                  rows={Object.entries(current.probabilities || {})
                    .sort((a: any, b: any) => b[1] - a[1])
                    .map(([k, p]: any, i) => ({
                      key: k,
                      label: pretty(k),
                      value: Math.round(Number(p) * 100),
                      color: i === 0 ? '#6a83ff' : '#4a5577'
                    }))}
                />
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}
