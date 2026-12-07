import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, FlaskConical } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { Band, Empty, Field, ModelStatus, Panel, Segmented, SkeletonRows } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { TARGET_F1 } from '../lib/format'

const ALGORITHMS = [
  { value: 'XGBoost', note: 'Boosted trees. Usually the strongest score.' },
  { value: 'Random Forest', note: 'Many trees voting. Steady on noisy labels.' },
  { value: 'Logistic Regression', note: 'Linear and quick. A good baseline.' }
]

const STAGES = [
  ['queued', 'Queued'],
  ['preprocessing_data', 'Clean text'],
  ['extracting_features', 'Extract features'],
  ['fitting_classifier', 'Fit classifier'],
  ['evaluating', 'Evaluate']
]

// The F1 axis starts at 0.5 so differences between usable models are visible.
const f1Pos = (f1: number) => Math.max(0, Math.min(100, ((f1 - 0.5) / 0.5) * 100))

export const TrainModel: React.FC = () => {
  const navigate = useNavigate()
  const { hasRole } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()

  const [pickedDatasetId, setPickedDatasetId] = useState('')
  const [algorithm, setAlgorithm] = useState('XGBoost')
  const [featureType, setFeatureType] = useState('TF-IDF')
  const [testSplit, setTestSplit] = useState(20)

  const { data: datasets } = useQuery({ queryKey: ['datasets'], queryFn: () => api.datasets.list() })
  const { data: models, isLoading: modelsLoading } = useQuery({
    queryKey: ['models'],
    queryFn: () => api.models.list(),
    refetchInterval: 3000
  })

  const datasetId = pickedDatasetId || datasets?.[0]?.id || ''
  const dataset = datasets?.find((d: any) => d.id === datasetId)
  const testRows = dataset ? Math.round((dataset.row_count * testSplit) / 100) : 0

  const train = useMutation({
    mutationFn: () =>
      api.models.train({ dataset_id: datasetId, algorithm, feature_type: featureType, test_split: testSplit / 100 }),
    onSuccess: () => {
      toast(`Training ${algorithm} on ${dataset?.name}`)
      queryClient.invalidateQueries({ queryKey: ['models'] })
    },
    onError: (err: any) => toast(err?.message || 'Training could not start', 'error')
  })

  const runs: any[] = models || []
  const active = runs.find((m) => m.status === 'training')
  const stageIndex = active ? Math.max(0, STAGES.findIndex(([k]) => k === (active.progress_stage || 'queued'))) : -1
  const busy = train.isPending || !!active
  const best = runs.reduce((top, m) => ((m.metrics?.f1 ?? -1) > (top?.metrics?.f1 ?? -1) ? m : top), null as any)

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <p className="text-lg text-accent-soft" role="status">
          {active ? (
            <>
              Training <span className="font-semibold text-fg">{active.name} {active.version}</span> with {active.algorithm}
            </>
          ) : best?.metrics?.f1 != null ? (
            <>
              Best run so far: <span className="font-semibold text-fg">{best.name} {best.version}</span>, F1{' '}
              <span className="num font-semibold text-fg">{best.metrics.f1.toFixed(2)}</span>
            </>
          ) : (
            'No training runs yet'
          )}
        </p>
        <ol className="mt-5 grid grid-cols-5 gap-1.5 sm:gap-2">
          {STAGES.map(([key, label], i) => {
            const done = i < stageIndex
            const now = i === stageIndex
            return (
              <li key={key} aria-current={now ? 'step' : undefined}>
                <span className="block h-2 rounded-sm overflow-hidden bg-white/10">
                  {(done || now) && <span className={`block h-full ${now ? 'skeleton rounded-none! bg-accent-soft!' : 'bar-fill rounded-none! bg-accent'}`} />}
                </span>
                <span className={`mt-2 hidden sm:flex items-center gap-1.5 ${done || now ? 'text-fg' : 'text-accent-soft/80'}`}>
                  {done && <Check size={15} className="text-pos" />}
                  {label}
                </span>
              </li>
            )
          })}
        </ol>
        {active && <p className="sm:hidden mt-2">{STAGES[stageIndex][1]}</p>}
      </Band>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-5 flex-1">
        <Panel title="New training run">
          <form
            className="flex flex-col gap-6 flex-1"
            onSubmit={(e) => {
              e.preventDefault()
              train.mutate()
            }}
          >
            <Field label="Dataset">
              <select value={datasetId} onChange={(e) => setPickedDatasetId(e.target.value)} className="field">
                {(datasets || []).map((d: any) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.row_count} rows)
                  </option>
                ))}
              </select>
            </Field>

            <fieldset>
              <legend className="mb-1.5 font-medium text-soft">Algorithm</legend>
              <div className="flex flex-col rounded-xl overflow-hidden border border-line divide-y divide-line">
                {ALGORITHMS.map((a) => {
                  const on = algorithm === a.value
                  return (
                    <label
                      key={a.value}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent-soft ${
                        on ? 'bg-accent/18' : 'hover:bg-white/4'
                      }`}
                    >
                      <input type="radio" name="algorithm" className="sr-only" checked={on} onChange={() => setAlgorithm(a.value)} />
                      <span className={`grid place-items-center w-4.5 h-4.5 rounded-full border-2 transition-colors ${on ? 'border-accent-soft' : 'border-muted'}`}>
                        <span className={`w-2 h-2 rounded-full bg-accent-soft transition-transform ${on ? 'scale-100' : 'scale-0'}`} />
                      </span>
                      <span>
                        <span className="block font-semibold">{a.value}</span>
                        <span className="block text-muted">{a.note}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <div>
              <p className="mb-1.5 font-medium text-soft">Features</p>
              <Segmented
                label="Feature type"
                value={featureType}
                onChange={setFeatureType}
                options={[
                  { value: 'TF-IDF', label: 'TF-IDF' },
                  { value: 'BERT embeddings', label: 'BERT embeddings' }
                ]}
              />
              <p className="mt-2 text-[0.8125rem] text-muted">
                {featureType === 'TF-IDF' ? 'Counts which words matter. Trains in seconds.' : 'Compares meaning, not words. Slower to train.'}
              </p>
            </div>

            <div>
              <label htmlFor="split" className="flex justify-between mb-3 font-medium text-soft">
                Held back for testing
                <span className="num text-fg">
                  {testSplit}%{dataset ? `, about ${testRows} rows` : ''}
                </span>
              </label>
              <input
                id="split"
                type="range"
                min={10}
                max={40}
                step={5}
                value={testSplit}
                onChange={(e) => setTestSplit(Number(e.target.value))}
                className="range"
                style={{ '--fill': `${((testSplit - 10) / 30) * 100}%` } as React.CSSProperties}
              />
            </div>

            {hasRole('data_scientist') ? (
              <button type="submit" disabled={busy || !datasetId} className="btn btn-primary min-h-11 mt-auto">
                <FlaskConical size={17} /> {busy ? 'Training in progress...' : 'Train model'}
              </button>
            ) : (
              <p className="mt-auto text-muted">Only data scientists and admins can start a training run.</p>
            )}
          </form>
        </Panel>

        <Panel
          title="Runs"
          aside={<span className="text-[0.8125rem] text-muted">F1 from 0.5 to 1.0, line marks the {TARGET_F1} target</span>}
        >
          {modelsLoading ? (
            <SkeletonRows rows={7} />
          ) : runs.length === 0 ? (
            <Empty title="No training runs yet">Pick a labeled dataset and start the first one.</Empty>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {runs.map((m) => {
                const f1 = m.metrics?.f1 as number | undefined
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/models/evaluate?id=${m.id}`)}
                      className="w-full grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_6.5rem] items-center gap-x-5 gap-y-2 px-2 py-3 rounded-xl text-left hover:bg-white/4 transition-colors"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {m.name} {m.version}
                        </span>
                        <span className="block truncate text-muted">
                          {m.algorithm}, {m.feature_type}
                        </span>
                      </span>
                      <span className="order-3 md:order-2 col-span-2 md:col-span-1 flex items-center gap-3">
                        <span className="relative flex-1 h-2 rounded-r bg-white/6">
                          {f1 !== undefined && (
                            <span
                              className={`bar-fill block ${f1 >= TARGET_F1 ? 'bg-[#6a83ff]' : 'bg-[#4a5577]'}`}
                              style={{ width: `${f1Pos(f1)}%` }}
                            />
                          )}
                          <span className="absolute -inset-y-1 w-px bg-fg/70" style={{ left: `${f1Pos(TARGET_F1)}%` }} />
                        </span>
                        <span className="num w-9 text-right font-semibold">{f1 !== undefined ? f1.toFixed(2) : ''}</span>
                      </span>
                      <span className="order-2 md:order-3 text-right">
                        <ModelStatus status={m.status} f1={f1} />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
