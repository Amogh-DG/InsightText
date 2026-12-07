import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Tags } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { Badge, Bars, CountUp, Empty, Field, Panel, Segmented, SentimentBadge, Voice } from '../components/ui'
import { pretty } from '../lib/format'

const EXAMPLES = [
  'I was billed twice this month and the support team has not answered my emails for a week.',
  'Package arrived late and the box was crushed.',
  'The new layout is great, setup took two minutes.'
]

export const ClassifyText: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [pickedModelId, setPickedModelId] = useState('')
  const [pickedDatasetId, setPickedDatasetId] = useState('')
  const [activeTab, setActiveTab] = useState<'text' | 'dataset'>('text')
  const [inputText, setInputText] = useState(EXAMPLES[0])
  const [onlyLabel, setOnlyLabel] = useState<string | null>(null)

  const { data: models, isLoading: modelsLoading } = useQuery({ queryKey: ['models'], queryFn: () => api.models.list() })
  const { data: datasets } = useQuery({ queryKey: ['datasets'], queryFn: () => api.datasets.list() })

  const modelId = pickedModelId || (models?.find((m: any) => m.status === 'deployed') || models?.[0])?.id || ''
  const datasetId = pickedDatasetId || datasets?.[0]?.id || ''
  const hasModels = !!models?.length

  const classify = useMutation({
    mutationFn: async (input: { mode: 'text' | 'dataset'; text: string }) => {
      const base = { model_id: modelId || undefined }
      if (input.mode === 'dataset') {
        return { mode: input.mode, results: await api.classify.run({ ...base, dataset_id: datasetId }), reading: null }
      }
      // The reading (sentiment, intent, entities) enriches the result but must not block it.
      const [results, reading] = await Promise.all([
        api.classify.run({ ...base, text: input.text }),
        api.analysis.text(input.text).catch(() => null)
      ])
      return { mode: input.mode, results, reading }
    },
    onMutate: () => setOnlyLabel(null),
    onError: (err: any) => toast(err?.message || 'Classification failed', 'error')
  })

  const run = () => classify.mutate({ mode: activeTab, text: inputText.trim() })
  const outcome = classify.data
  const single = outcome?.mode === 'text' ? outcome.results[0] : null
  const batch: any[] = outcome?.mode === 'dataset' ? outcome.results : []

  const tally = new Map<string, number>()
  batch.forEach((r) => tally.set(r.predicted_label, (tally.get(r.predicted_label) || 0) + 1))
  const tallyRows = [...tally.entries()].sort((a, b) => b[1] - a[1])

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-5 flex-1">
      <Panel className="gap-5">
        <Field label="Model">
          <select value={modelId} onChange={(e) => setPickedModelId(e.target.value)} disabled={!hasModels} className="field">
            {(models || []).map((m: any) => (
              <option key={m.id} value={m.id}>
                {m.name} {m.version} {m.status === 'deployed' ? '(deployed)' : ''}
              </option>
            ))}
          </select>
        </Field>

        <div>
          <Segmented
            label="Source"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'text', label: 'Paste text' },
              { value: 'dataset', label: 'Choose dataset' }
            ]}
          />
        </div>

        {activeTab === 'text' ? (
          <>
            <textarea
              aria-label="Text to classify"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && inputText.trim() && hasModels) run()
              }}
              placeholder="Paste a customer message or piece of feedback"
              className="field flex-1 min-h-44 p-4! font-voice text-lg"
            />
            <div>
              <p className="mb-1 text-muted">Or try one of these</p>
              <ul className="-mx-2">
                {EXAMPLES.filter((t) => t !== inputText).map((t) => (
                  <li key={t}>
                    <button
                      type="button"
                      onClick={() => setInputText(t)}
                      className="w-full px-2 py-1.5 rounded-lg text-left font-voice text-soft hover:text-fg hover:bg-white/5 transition-colors"
                    >
                      {t}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : (
          <Field label="Dataset" hint="Classifies up to the first 100 rows." className="flex-1">
            <select value={datasetId} onChange={(e) => setPickedDatasetId(e.target.value)} className="field">
              {(datasets || []).map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.row_count} rows)
                </option>
              ))}
            </select>
          </Field>
        )}

        <button
          type="button"
          onClick={run}
          disabled={classify.isPending || !hasModels || (activeTab === 'text' ? !inputText.trim() : !datasetId)}
          className="btn btn-primary min-h-11"
        >
          <Tags size={17} />
          {classify.isPending ? 'Classifying...' : activeTab === 'text' ? 'Classify' : 'Classify dataset'}
        </button>
      </Panel>

      <Panel title="Result" className="min-h-96">
        {!hasModels && !modelsLoading ? (
          <Empty
            title="No model exists yet"
            action={
              <button type="button" onClick={() => navigate('/models/train')} className="btn btn-primary">
                Train model
              </button>
            }
          >
            Train a model on a labeled dataset, then come back to classify text with it.
          </Empty>
        ) : classify.isPending ? (
          <div className="flex-1 flex items-center" role="status">
            <p className="reading font-voice text-2xl leading-relaxed">
              {classify.variables?.mode === 'dataset' ? 'Reading the dataset, row by row' : classify.variables?.text}
            </p>
          </div>
        ) : single ? (
          <div key={single.id || single.text} className="flex flex-col gap-8 flex-1">
            <Voice text={single.text} entities={outcome?.reading?.entities} className="text-xl sm:text-2xl leading-relaxed!" />
            <div className="swap-in flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-muted">Label</p>
                <p className="text-3xl sm:text-4xl font-bold tracking-tight">{pretty(single.predicted_label)}</p>
              </div>
              <p className="text-right">
                <span className="text-3xl sm:text-4xl font-bold">
                  <CountUp value={Math.round(single.confidence * 100)} />%
                </span>
                <span className="block text-muted">confident</span>
              </p>
            </div>
            <Bars
              rows={Object.entries(single.probabilities || {})
                .sort((a: any, b: any) => b[1] - a[1])
                .map(([k, p]: any, i) => ({
                  key: k,
                  label: pretty(k),
                  value: Math.round(p * 100),
                  color: i === 0 ? '#6a83ff' : '#4a5577'
                }))}
            />
            {outcome?.reading && (
              <dl className="swap-in mt-auto pt-5 border-t border-line grid grid-cols-2 sm:grid-cols-3 gap-5" style={{ animationDelay: '160ms' }}>
                <div>
                  <dt className="mb-1 text-muted">Sentiment</dt>
                  <dd>
                    <SentimentBadge label={outcome.reading.sentiment_label} />
                  </dd>
                </div>
                <div>
                  <dt className="mb-1 text-muted">Intent</dt>
                  <dd>
                    <Badge>{pretty(outcome.reading.intent)}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className="mb-1 text-muted">Marked in the text</dt>
                  <dd className="font-medium">
                    {outcome.reading.entities?.length
                      ? `${outcome.reading.entities.length} ${outcome.reading.entities.length === 1 ? 'entity' : 'entities'}`
                      : 'No entities'}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        ) : batch.length ? (
          <div className="flex flex-col gap-6">
            <Bars
              max={tallyRows[0][1]}
              active={onlyLabel}
              onPick={(k) => setOnlyLabel((p) => (p === k ? null : k))}
              rows={tallyRows.map(([k, n]) => ({ key: k, label: pretty(k), value: n, note: String(n) }))}
            />
            <ul key={onlyLabel || 'all'} className="swap-in divide-y divide-line/60 border-t border-line max-h-[60dvh] overflow-y-auto pr-2">
              {batch
                .filter((r) => !onlyLabel || r.predicted_label === onlyLabel)
                .map((r, i) => (
                  <li key={r.id || i} className="py-3 flex flex-col sm:flex-row sm:items-center gap-x-5 gap-y-1.5">
                    <Voice text={r.text} className="flex-1 min-w-0 text-[0.9375rem]" />
                    <span className="flex items-center gap-3 shrink-0">
                      <Badge tone="accent">{pretty(r.predicted_label)}</Badge>
                      <span className="num w-10 text-right font-semibold">{Math.round(r.confidence * 100)}%</span>
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        ) : (
          <Empty title="Ready when you are">
            The model picks a label and shows how sure it is. Names, dates and amounts get marked in the text.
          </Empty>
        )}
      </Panel>
    </div>
  )
}
