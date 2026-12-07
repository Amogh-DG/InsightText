import React, { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, RefreshCw } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { Badge, Band, Bars, Empty, Field, Panel, Segmented, SkeletonRows, Voice } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { pretty } from '../lib/format'

const STANDARD_LABELS = ['Billing', 'Delivery', 'Product quality', 'Support']

const draftKey = (kind: 'comment' | 'label' | 'time', id: string) => `feedback_${kind}_${id}`
const same = (a: string, b: string) => pretty(a).toLowerCase() === pretty(b).toLowerCase()

// Models trained on other datasets can predict labels outside the standard four.
const labelOptions = (item: any): string[] => {
  const extra = Object.keys(item?.probabilities || {})
    .map(pretty)
    .filter((l) => !STANDARD_LABELS.some((s) => same(s, l)))
  return [...STANDARD_LABELS, ...new Set(extra)]
}

export const ReviewFeedback: React.FC = () => {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { hasRole } = useAuth()
  const [scope, setScope] = useState<'low' | 'all'>('low')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [correctedLabel, setCorrectedLabel] = useState(STANDARD_LABELS[2])
  const [comment, setComment] = useState('')
  const [draftTime, setDraftTime] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['predictionsReview', scope === 'low'],
    queryFn: () => api.feedback.listPredictions(scope === 'low')
  })

  const items: any[] = data || []
  const waiting = items.filter((p) => !p.has_feedback)
  const current = items.find((p) => p.id === pickedId) || waiting[0] || items[0]
  const currentId: string | undefined = current?.id
  const options = labelOptions(current)

  useEffect(() => {
    if (!current) return
    const saved = localStorage.getItem(draftKey('label', current.id)) || current.predicted_label
    setCorrectedLabel(labelOptions(current).find((l) => same(l, saved)) || STANDARD_LABELS[0])
    setComment(localStorage.getItem(draftKey('comment', current.id)) || '')
    setDraftTime(localStorage.getItem(draftKey('time', current.id)))
    // Reload the draft only when another item opens, not on every refetch.
  }, [currentId])

  const saveDraft = (kind: 'comment' | 'label', value: string) => {
    if (!currentId) return
    const now = new Date().toTimeString().slice(0, 5)
    localStorage.setItem(draftKey(kind, currentId), value)
    localStorage.setItem(draftKey('time', currentId), now)
    setDraftTime(now)
  }

  const submit = useMutation({
    mutationFn: (id: string) =>
      api.feedback.submit({
        prediction_id: id,
        corrected_label: correctedLabel,
        comment: comment || undefined,
        status: 'submitted'
      }),
    onSuccess: (_, id) => {
      for (const kind of ['comment', 'label', 'time'] as const) localStorage.removeItem(draftKey(kind, id))
      toast(`Saved as ${correctedLabel}`)
      const at = items.findIndex((p) => p.id === id)
      const next = [...items.slice(at + 1), ...items.slice(0, at)].find((p) => !p.has_feedback)
      setPickedId(next?.id ?? id)
      if (!next) {
        setComment('')
        setDraftTime(null)
      }
      queryClient.invalidateQueries({ queryKey: ['predictionsReview'] })
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] })
    },
    onError: (err: any) => toast(err?.message || 'The correction was not saved', 'error')
  })

  const retrain = useMutation({
    mutationFn: () => api.feedback.retrain(),
    onSuccess: (res) => {
      toast(res?.message || 'Retraining started on feedback data')
      queryClient.invalidateQueries({ queryKey: ['models'] })
    },
    onError: (err: any) => toast(err?.message || 'Retraining failed', 'error')
  })

  const reviewed = items.length - waiting.length
  const changed = current && !same(correctedLabel, current.predicted_label)

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-lg text-accent-soft">
            <span className="num font-semibold text-fg">{waiting.length}</span> waiting,{' '}
            <span className="num font-semibold text-fg">{reviewed}</span> reviewed
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="Which predictions"
              value={scope}
              onChange={(v) => {
                setScope(v)
                setPickedId(null)
              }}
              options={[
                { value: 'low', label: 'Low confidence' },
                { value: 'all', label: 'All predictions' }
              ]}
            />
            {hasRole('data_scientist', 'admin') && (
              <button type="button" onClick={() => retrain.mutate()} disabled={retrain.isPending} className="btn btn-quiet">
                <RefreshCw size={16} /> {retrain.isPending ? 'Starting...' : 'Retrain on feedback'}
              </button>
            )}
          </div>
        </div>
        {items.length > 0 && (
          <ol className="mt-5 flex gap-1" aria-label="Review progress">
            {items.map((p, i) => (
              <li key={p.id} className="flex-1 min-w-0">
                <button
                  type="button"
                  aria-label={`Item ${i + 1}, ${p.has_feedback ? 'reviewed' : 'waiting'}`}
                  onClick={() => setPickedId(p.id)}
                  className="group block w-full py-1.5"
                >
                  <span
                    className={`block h-2 transition-[background-color,transform] duration-300 group-hover:scale-y-150 ${
                      p.id === currentId ? 'bg-white scale-y-150' : p.has_feedback ? 'bg-pos' : 'bg-white/20'
                    }`}
                  />
                </button>
              </li>
            ))}
          </ol>
        )}
      </Band>

      {isLoading ? (
        <SkeletonRows rows={8} />
      ) : !current ? (
        <Panel className="flex-1">
          <Empty title="No predictions to review">
            {scope === 'low' ? 'The model was confident about everything it labeled.' : 'Classify some text first, then check the labels here.'}
          </Empty>
        </Panel>
      ) : (
        <div className="grid xl:grid-cols-[20rem_minmax(0,1fr)] gap-5 flex-1 items-start xl:items-stretch">
          <Panel title="Queue" flush className="order-2 xl:order-1">
            <ul className="px-2 pb-2 flex flex-col gap-0.5 max-h-[26rem] xl:max-h-[calc(100dvh-19rem)] overflow-y-auto">
              {items.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={p.id === currentId}
                    onClick={() => setPickedId(p.id)}
                    className={`w-full px-3 py-2.5 rounded-lg text-left transition-colors ${
                      p.id === currentId ? 'bg-accent/18' : 'hover:bg-white/4'
                    }`}
                  >
                    <span className="block truncate font-voice">{p.text}</span>
                    <span className="mt-0.5 flex items-center gap-2 text-[0.8125rem] text-muted">
                      {pretty(p.predicted_label)}, {Math.round(p.confidence * 100)}%
                      {p.has_feedback && (
                        <span className="ml-auto flex items-center gap-1 text-[#5fdcb2]">
                          <Check size={14} /> Reviewed
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="order-1 xl:order-2 p-6! sm:p-8!">
            <div key={currentId} className="swap-in flex flex-col gap-8 flex-1">
              <Voice text={current.text} className="text-2xl sm:text-[1.75rem] leading-snug! max-w-[34ch] text-balance" />

              <div className="grid lg:grid-cols-2 gap-x-12 gap-y-8">
                <div>
                  <h2 className="panel-title mb-3">What the model thinks</h2>
                  <Bars
                    rows={Object.entries(current.probabilities || {})
                      .sort((a: any, b: any) => b[1] - a[1])
                      .map(([k, p]: any, i) => ({
                        key: k,
                        label: pretty(k),
                        value: Math.round(p * 100),
                        color: i === 0 ? '#6a83ff' : '#4a5577'
                      }))}
                  />
                </div>

                <div className="flex flex-col gap-5">
                  <fieldset>
                    <legend className="panel-title mb-3">The right label</legend>
                    <div className="flex flex-wrap gap-2">
                      {options.map((l) => (
                        <button
                          key={l}
                          type="button"
                          aria-pressed={l === correctedLabel}
                          onClick={() => {
                            setCorrectedLabel(l)
                            saveDraft('label', l)
                          }}
                          className={`btn ${l === correctedLabel ? 'btn-primary' : 'btn-quiet'}`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <Field label="Comment (optional)">
                    <input
                      type="text"
                      value={comment}
                      onChange={(e) => {
                        setComment(e.target.value)
                        saveDraft('comment', e.target.value)
                      }}
                      placeholder="Why this label?"
                      className="field"
                    />
                  </Field>
                </div>
              </div>

              <div className="mt-auto pt-5 border-t border-line flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
                <span className="mr-auto flex items-center gap-3 text-muted">
                  {current.has_feedback && <Badge tone="pos">Already reviewed</Badge>}
                  {draftTime && `Draft saved ${draftTime}`}
                </span>
                <button
                  type="button"
                  onClick={() => submit.mutate(current.id)}
                  disabled={submit.isPending}
                  className="btn btn-primary min-h-11"
                >
                  {submit.isPending ? 'Saving...' : changed ? `Correct to ${correctedLabel}` : `Confirm ${correctedLabel}`}
                </button>
              </div>
            </div>
          </Panel>
        </div>
      )}
    </div>
  )
}
