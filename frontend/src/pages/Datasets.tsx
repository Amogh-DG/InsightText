import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Highlighter, Search, Trash2, Upload } from 'lucide-react'
import { api } from '../api/client'
import { DocumentField } from '../components/DocumentField'
import { useToast } from '../components/Toast'
import { Badge, Band, Empty, Panel, SkeletonRows, Voice } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatDate, pretty, SERIES_COLORS } from '../lib/format'

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = status.toLowerCase()
  if (s === 'ready') return <Badge tone="pos">Ready</Badge>
  if (s === 'processing' || s === 'uploading') return <Badge tone="warn">Processing</Badge>
  return <Badge tone="neg">Failed</Badge>
}

export const Datasets: React.FC = () => {
  const navigate = useNavigate()
  const { hasRole } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const canEdit = hasRole('analyst', 'data_scientist')

  const { data: datasets, isLoading } = useQuery({
    queryKey: ['datasets'],
    queryFn: () => api.datasets.list()
  })

  const all: any[] = datasets || []
  const filtered = all.filter((d) => {
    const q = searchTerm.toLowerCase()
    const matchesSearch = d.name.toLowerCase().includes(q) || d.source.toLowerCase().includes(q)
    return matchesSearch && (statusFilter === 'all' || d.status.toLowerCase() === statusFilter)
  })
  const selected = all.find((d) => d.id === params.get('id')) || filtered[0]
  const select = (id: string) => setParams({ id }, { replace: true })

  const { data: preview, isLoading: previewLoading } = useQuery({
    queryKey: ['datasetPreview', selected?.id],
    queryFn: () => api.datasets.getStoredPreview(selected.id, 10),
    enabled: !!selected
  })

  const deleteMutation = useMutation({
    mutationFn: (d: any) => api.datasets.delete(d.id),
    onSuccess: (_, d) => {
      toast(`Deleted ${d.name}`)
      setParams({}, { replace: true })
      queryClient.invalidateQueries({ queryKey: ['datasets'] })
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] })
    },
    onError: (err: any) => toast(err?.message || 'The dataset could not be deleted', 'error')
  })

  const totalRows = all.reduce((a, d) => a + d.row_count, 0)
  const sorted = [...all].sort((a, b) => b.row_count - a.row_count)
  const groups = sorted.slice(0, 5).map((d, i) => ({
    key: d.id,
    label: d.name,
    share: d.row_count,
    color: SERIES_COLORS[i],
    note: d.row_count.toLocaleString()
  }))
  const rest = sorted.slice(5).reduce((a, d) => a + d.row_count, 0)
  if (rest) groups.push({ key: 'rest', label: 'Other datasets', share: rest, color: '#8f9ab0', note: rest.toLocaleString() })

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <p className="text-lg text-accent-soft">
            <span className="num font-semibold text-fg">{totalRows.toLocaleString()}</span> rows in{' '}
            <span className="num font-semibold text-fg">{all.length}</span> {all.length === 1 ? 'dataset' : 'datasets'}
          </p>
          {canEdit && (
            <button type="button" onClick={() => navigate('/datasets/upload')} className="btn btn-primary">
              <Upload size={17} /> Upload dataset
            </button>
          )}
        </div>
        {totalRows > 0 && (
          <DocumentField
            total={totalRows}
            groups={groups}
            height={120}
            active={params.get('id')}
            onPick={(k) => k !== 'rest' && select(k)}
            label="Rows by dataset"
          />
        )}
      </Band>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-5 flex-1 items-stretch">
        <Panel flush>
          <div className="flex flex-col sm:flex-row gap-3 p-4">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                aria-label="Search datasets"
                placeholder="Search datasets"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="field pl-10!"
              />
            </div>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="field sm:w-40!"
            >
              <option value="all">All statuses</option>
              <option value="ready">Ready</option>
              <option value="processing">Processing</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {isLoading ? (
            <SkeletonRows className="p-5" />
          ) : filtered.length === 0 ? (
            <Empty title={all.length ? 'No dataset matches' : 'No datasets yet'}>
              {all.length ? 'Clear the search or choose another status.' : 'Upload a CSV, XLSX or JSON file to begin.'}
            </Empty>
          ) : (
            <ul className="px-2 pb-2 flex flex-col gap-1">
              {filtered.map((d) => {
                const isOpen = selected?.id === d.id
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      aria-pressed={isOpen}
                      onClick={() => select(d.id)}
                      className={`w-full text-left flex items-center gap-4 px-3 py-3.5 rounded-xl transition-colors ${
                        isOpen ? 'bg-accent/18' : 'hover:bg-white/4'
                      }`}
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block truncate text-base font-semibold">{d.name}</span>
                        <span className="block text-muted">
                          {pretty(d.source)}, added {formatDate(d.created_at)}
                        </span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className="num block font-semibold">{d.row_count.toLocaleString()} rows</span>
                        <span className="mt-1 block">
                          <StatusBadge status={d.status} />
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        {selected ? (
          <Panel
            title={selected.name}
            aside={
              canEdit && (
                <div className="flex items-center gap-2">
                  <button type="button" className="btn btn-quiet" onClick={() => navigate(`/analysis?dataset=${selected.id}`)}>
                    <Highlighter size={16} /> Analyze
                  </button>
                  <button
                    type="button"
                    className="btn-icon hover:text-neg!"
                    aria-label={`Delete ${selected.name}`}
                    title="Delete dataset"
                    disabled={deleteMutation.isPending}
                    onClick={() => {
                      if (confirm(`Delete "${selected.name}" and its ${selected.row_count} rows?`)) deleteMutation.mutate(selected)
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              )
            }
          >
            <dl className="flex flex-wrap gap-x-8 gap-y-2 pb-4 border-b border-line">
              {[
                ['Text column', selected.text_column],
                ['Label column', selected.label_column],
                ['Time column', selected.time_column]
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.8125rem] text-muted">{k}</dt>
                  <dd className="font-medium">{v || 'None'}</dd>
                </div>
              ))}
            </dl>
            {previewLoading ? (
              <SkeletonRows rows={8} className="pt-5" />
            ) : preview?.rows?.length ? (
              <ol key={selected.id} className="swap-in divide-y divide-line/60">
                {preview.rows.map((r: any, i: number) => (
                  <li key={i} className="py-3 flex flex-col sm:flex-row sm:items-baseline gap-x-5 gap-y-1.5">
                    <Voice text={String(r[selected.text_column] ?? '')} className="flex-1 min-w-0 text-[0.9375rem]" />
                    <span className="flex items-center gap-3 shrink-0">
                      {selected.label_column && r[selected.label_column] && <Badge>{pretty(r[selected.label_column])}</Badge>}
                      {selected.time_column && r[selected.time_column] && (
                        <span className="num text-[0.8125rem] text-muted">{formatDate(r[selected.time_column], false)}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty title="No rows to preview" />
            )}
            {preview?.rows?.length > 0 && (
              <p className="mt-auto pt-3 text-[0.8125rem] text-muted">
                First {preview.rows.length} of {selected.row_count.toLocaleString()} rows
              </p>
            )}
          </Panel>
        ) : (
          <Panel>
            <Empty title="Pick a dataset to preview its rows" />
          </Panel>
        )}
      </div>
    </div>
  )
}
