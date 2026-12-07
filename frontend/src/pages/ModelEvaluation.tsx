import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Rocket } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { Band, CountUp, Empty, ModelStatus, PageSkeleton, Panel } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatDate, pretty, TARGET_F1 } from '../lib/format'

export const ModelEvaluation: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { hasRole } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [cell, setCell] = useState<[number, number] | null>(null)

  const { data: models, isLoading } = useQuery({ queryKey: ['models'], queryFn: () => api.models.list() })
  const { data: datasets } = useQuery({ queryKey: ['datasets'], queryFn: () => api.datasets.list() })

  const wanted = params.get('id')
  const model =
    models?.find((m: any) => (wanted ? m.id === wanted : m.status === 'deployed')) || models?.[0]

  const deploy = useMutation({
    mutationFn: () => api.models.deploy(model.id),
    onSuccess: () => {
      toast(`${model.name} ${model.version} is now in use`)
      queryClient.invalidateQueries({ queryKey: ['models'] })
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] })
    },
    onError: (err: any) => toast(err?.message || 'The model could not be deployed', 'error')
  })

  if (isLoading) return <PageSkeleton />
  if (!model) {
    return (
      <Empty
        title="No models yet"
        action={
          <button type="button" className="btn btn-primary" onClick={() => navigate('/models')}>
            Train a model
          </button>
        }
      >
        Scores and mistakes show up here after the first training run.
      </Empty>
    )
  }

  const metrics = model.metrics || {}
  const f1: number | undefined = metrics.f1
  const matrix: number[][] = metrics.confusion_matrix?.matrix || []
  const labels: string[] = metrics.confusion_matrix?.labels || []
  const perClass = Object.entries(metrics.per_class_report || {}) as [string, any][]
  const maxVal = Math.max(1, ...matrix.flat())
  const total = matrix.flat().reduce((a, b) => a + b, 0)
  const wrong = total - matrix.reduce((a, row, i) => a + (row[i] || 0), 0)
  const dataset = datasets?.find((d: any) => d.id === model.dataset_id)

  const describe = () => {
    if (!cell) return total ? `${wrong} of ${total} test messages got the wrong label. Hover or tap a cell for details.` : ''
    const [r, c] = cell
    const n = matrix[r][c]
    return r === c
      ? `${n} ${pretty(labels[r])} messages labeled correctly`
      : `${n} ${pretty(labels[r])} messages mistaken for ${pretty(labels[c])}`
  }

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <select
              aria-label="Model"
              value={model.id}
              onChange={(e) => {
                setCell(null)
                setParams({ id: e.target.value }, { replace: true })
              }}
              className="field w-auto! max-w-full font-semibold text-base"
            >
              {models!.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.version}
                </option>
              ))}
            </select>
            <ModelStatus status={model.status} f1={f1} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => navigate('/models')} className="btn btn-quiet">
              <RefreshCw size={16} /> Retrain
            </button>
            {hasRole('data_scientist') && ['trained', 'archived'].includes(model.status) && (
              <button type="button" onClick={() => deploy.mutate()} disabled={deploy.isPending} className="btn btn-primary">
                <Rocket size={16} /> {deploy.isPending ? 'Deploying...' : 'Deploy'}
              </button>
            )}
          </div>
        </div>

        {f1 !== undefined ? (
          <div className="mt-7 grid lg:grid-cols-[auto_minmax(0,1fr)] gap-x-14 gap-y-6 items-end">
            <p>
              <span className="block text-accent-soft">F1 score</span>
              <span className="text-6xl sm:text-7xl font-bold tracking-tight leading-none">
                <CountUp value={f1} decimals={2} />
              </span>
              <span className={`block mt-2 ${f1 >= TARGET_F1 ? 'text-[#5fdcb2]' : 'text-[#ff9d8d]'}`}>
                {f1 >= TARGET_F1 ? `Meets the ${TARGET_F1} target` : `Below the ${TARGET_F1} target`}
              </span>
            </p>
            <dl className="grid sm:grid-cols-3 gap-x-8 gap-y-4">
              {[
                ['Accuracy', metrics.accuracy],
                ['Precision', metrics.precision],
                ['Recall', metrics.recall]
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="flex items-baseline justify-between gap-3">
                    <span className="text-accent-soft">{k}</span>
                    <span className="text-2xl font-semibold">{v != null ? <CountUp value={v} decimals={2} /> : 'None'}</span>
                  </dt>
                  <dd className="relative mt-2 h-2 rounded-r bg-white/10" aria-hidden>
                    <span className="bar-fill block bg-accent-soft" style={{ width: `${(v || 0) * 100}%` }} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="mt-6 text-lg text-accent-soft">
            {model.status === 'failed' ? 'This run failed, so it has no scores.' : 'Scores appear when training finishes.'}
          </p>
        )}

        <dl className="mt-7 pt-4 border-t border-band-line flex flex-wrap gap-x-10 gap-y-3">
          {[
            ['Algorithm', model.algorithm],
            ['Features', model.feature_type],
            ['Trained on', dataset?.name || 'A deleted dataset'],
            ['Created', formatDate(model.created_at)]
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[0.8125rem] text-accent-soft">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </Band>

      <div className="grid xl:grid-cols-2 gap-5 flex-1">
        <Panel title="Where it gets confused">
          {matrix.length ? (
            <div onMouseLeave={() => setCell(null)}>
              <p className="min-h-6 mb-4 text-soft" aria-live="polite">
                {describe()}
              </p>
              <div className="overflow-x-auto pb-1">
                <table className="w-full min-w-[26rem] table-fixed border-separate border-spacing-0.5">
                  <caption className="sr-only">Confusion matrix. Rows are the true label, columns the predicted label.</caption>
                  <thead>
                    <tr>
                      <td className="w-28 pb-2 align-bottom text-[0.8125rem] text-muted">True label</td>
                      {labels.map((l, c) => (
                        <th
                          key={l}
                          scope="col"
                          className={`pb-2 px-1 align-bottom text-[0.8125rem] leading-tight font-medium transition-colors ${cell?.[1] === c ? 'text-fg' : 'text-muted'}`}
                        >
                          {pretty(l)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.map((row, r) => (
                      <tr key={labels[r]}>
                        <th
                          scope="row"
                          className={`pr-3 text-left leading-tight font-medium transition-colors ${cell?.[0] === r ? 'text-fg' : 'text-muted'}`}
                        >
                          {pretty(labels[r])}
                        </th>
                        {row.map((val, c) => {
                          const strength = val / maxVal
                          const right = r === c
                          const background =
                            val === 0
                              ? 'rgb(255 255 255 / 0.035)'
                              : right
                                ? `rgb(79 107 245 / ${0.3 + strength * 0.7})`
                                : `rgb(240 112 92 / ${0.22 + strength * 0.5})`
                          const inCross = cell && (cell[0] === r || cell[1] === c)
                          return (
                            <td
                              key={c}
                              onMouseEnter={() => setCell([r, c])}
                              onClick={() => setCell([r, c])}
                              className={`num h-16 rounded-md text-center text-base font-semibold transition-opacity ${
                                val === 0 ? 'text-muted' : 'text-white'
                              } ${cell && !inCross ? 'opacity-40' : ''}`}
                              style={{ background }}
                            >
                              {val}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[0.8125rem] text-muted">Columns show the predicted label. Blue is correct, coral is a mistake.</p>
            </div>
          ) : (
            <Empty title="No confusion matrix for this model">It was saved with summary scores only. Retrain it to get the full breakdown.</Empty>
          )}
        </Panel>

        <Panel title="Scores by label">
          {perClass.length ? (
            <div className="overflow-x-auto -mx-4">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Label</th>
                    <th className="w-1/3">F1</th>
                    <th className="text-right!">Precision</th>
                    <th className="text-right!">Recall</th>
                    <th className="text-right!">Tested</th>
                  </tr>
                </thead>
                <tbody>
                  {perClass.map(([name, m]) => (
                    <tr key={name}>
                      <td className="font-semibold">{pretty(name)}</td>
                      <td>
                        <span className="flex items-center gap-3">
                          <span className="hidden sm:block flex-1 h-2 rounded-r bg-white/6">
                            <span className="bar-fill block bg-[#6a83ff]" style={{ width: `${m.f1 * 100}%` }} />
                          </span>
                          <span className="num w-9 font-semibold">{m.f1.toFixed(2)}</span>
                        </span>
                      </td>
                      <td className="num text-right text-soft">{m.precision.toFixed(2)}</td>
                      <td className="num text-right text-soft">{m.recall.toFixed(2)}</td>
                      <td className="num text-right text-muted">{m.support?.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No per-label scores for this model" />
          )}
        </Panel>
      </div>
    </div>
  )
}
