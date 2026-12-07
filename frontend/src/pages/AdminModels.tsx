import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Rocket, Trash2, X } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { Empty, Field, ModelStatus, Panel, SkeletonRows } from '../components/ui'
import { formatDate, pretty } from '../lib/format'

export const AdminModels: React.FC = () => {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [threshold, setThreshold] = useState(0.6)
  const [intents, setIntents] = useState<string[]>([])
  const [newIntent, setNewIntent] = useState('')

  const { data: models, isLoading } = useQuery({ queryKey: ['models'], queryFn: () => api.models.list() })
  const { data: settings } = useQuery({ queryKey: ['systemSettings'], queryFn: () => api.settings.get() })

  useEffect(() => {
    if (!settings) return
    setThreshold(settings.confidence_threshold)
    setIntents(settings.intent_labels)
  }, [settings])

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['models'] })
    queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] })
  }
  const onError = (err: any) => toast(err?.message || 'That did not work', 'error')

  const deploy = useMutation({
    mutationFn: (m: any) => api.models.deploy(m.id),
    onSuccess: (_, m) => {
      toast(`${m.name} ${m.version} is now in use`)
      refresh()
    },
    onError
  })
  const remove = useMutation({
    mutationFn: (m: any) => api.models.delete(m.id),
    onSuccess: (_, m) => {
      toast(`Deleted ${m.name} ${m.version}`)
      refresh()
    },
    onError
  })
  const save = useMutation({
    mutationFn: () => api.settings.update({ confidence_threshold: threshold, intent_labels: intents }),
    onSuccess: () => {
      toast('Settings saved')
      queryClient.invalidateQueries({ queryKey: ['systemSettings'] })
    },
    onError
  })

  const addIntent = () => {
    const added = newIntent
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !intents.includes(s))
    if (added.length) setIntents([...intents, ...new Set(added)])
    setNewIntent('')
  }

  const dirty =
    !!settings && (threshold !== settings.confidence_threshold || intents.join('|') !== settings.intent_labels.join('|'))

  return (
    <div className="grid xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-5 flex-1 items-stretch">
      <Panel title="Models" flush>
        {isLoading ? (
          <SkeletonRows rows={7} className="p-5" />
        ) : !models?.length ? (
          <Empty title="No models yet">Train one from the Models page.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="pl-5!">Model</th>
                  <th className="hidden md:table-cell">Created</th>
                  <th className="text-right!">F1</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {models.map((m: any) => (
                  <tr key={m.id} className={m.status === 'deployed' ? 'bg-accent/10' : ''}>
                    <td className="pl-5!">
                      <Link to={`/models/evaluate?id=${m.id}`} className="font-semibold hover:underline underline-offset-4">
                        {m.name} {m.version}
                      </Link>
                      <span className="block text-muted">
                        {m.algorithm}, {m.feature_type}
                      </span>
                    </td>
                    <td className="hidden md:table-cell num text-muted whitespace-nowrap">{formatDate(m.created_at)}</td>
                    <td className="num text-right font-semibold">{m.metrics?.f1 != null ? m.metrics.f1.toFixed(2) : ''}</td>
                    <td>
                      <ModelStatus status={m.status} />
                    </td>
                    <td>
                      <span className="flex justify-end">
                        {['trained', 'archived'].includes(m.status) && (
                          <button
                            type="button"
                            className="btn-icon"
                            aria-label={`Deploy ${m.name} ${m.version}`}
                            title="Deploy"
                            disabled={deploy.isPending}
                            onClick={() => deploy.mutate(m)}
                          >
                            <Rocket size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-icon hover:text-neg!"
                          aria-label={`Delete ${m.name} ${m.version}`}
                          title="Delete"
                          disabled={remove.isPending}
                          onClick={() => {
                            if (confirm(`Delete model ${m.name} ${m.version}?`)) remove.mutate(m)
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="System settings">
        <form
          className="flex flex-col gap-8 flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <div>
            <label htmlFor="threshold" className="flex items-baseline justify-between font-medium text-soft">
              Low confidence threshold
              <span className="num text-3xl font-bold text-fg">{Math.round(threshold * 100)}%</span>
            </label>
            <input
              id="threshold"
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="range mt-3"
              style={{ '--fill': `${((threshold - 0.1) / 0.9) * 100}%` } as React.CSSProperties}
            />
            <p className="mt-2 text-[0.8125rem] text-muted">New analyses that score below this are flagged as uncertain.</p>
          </div>

          <div>
            <p className="mb-2 font-medium text-soft">Intent labels</p>
            <ul className="flex flex-wrap gap-2 mb-3">
              {intents.map((i) => (
                <li key={i} className="swap-in flex items-center gap-1 pl-3 pr-1 h-9 rounded-lg bg-white/8 font-medium">
                  {pretty(i)}
                  <button
                    type="button"
                    aria-label={`Remove ${i}`}
                    onClick={() => setIntents(intents.filter((x) => x !== i))}
                    className="grid place-items-center w-7 h-7 rounded-md text-muted hover:text-fg hover:bg-white/10"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-end gap-2">
              <Field label="Add a label" className="flex-1">
                <input
                  type="text"
                  value={newIntent}
                  onChange={(e) => setNewIntent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addIntent()
                    }
                  }}
                  className="field"
                />
              </Field>
              <button type="button" onClick={addIntent} disabled={!newIntent.trim()} className="btn btn-quiet">
                <Plus size={16} /> Add
              </button>
            </div>
          </div>

          <button type="submit" disabled={save.isPending || !dirty || !intents.length} className="btn btn-primary mt-auto">
            {save.isPending ? 'Saving...' : 'Save settings'}
          </button>
        </form>
      </Panel>
    </div>
  )
}
