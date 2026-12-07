import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Download, FileText, FileUp } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { Field, Panel, SkeletonRows, Voice } from '../components/ui'
import { formatDate, pretty } from '../lib/format'

type Problem = { row: string; problem: string }

const TEXT_NAMES = ['text', 'feedback_text', 'content', 'comment', 'review', 'body']
const LABEL_NAMES = ['label', 'category', 'class', 'intent', 'topic']
const TIME_NAMES = ['created_at', 'timestamp', 'date', 'time']

const STEPS = [
  { title: 'Choose a file', note: 'CSV, XLSX, JSON or TXT. Up to 20 MB and 50,000 rows.' },
  { title: 'Match the columns', note: 'Say which column holds the message. Labels allow training, dates allow forecasts.' },
  { title: 'Import', note: 'Rows are checked first, then every message is stored encrypted.' }
]

export const UploadData: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [columns, setColumns] = useState<string[]>([])
  const [previewRows, setPreviewRows] = useState<any[]>([])
  const [totalRows, setTotalRows] = useState(0)
  const [textColumn, setTextColumn] = useState('')
  const [labelColumn, setLabelColumn] = useState('')
  const [timeColumn, setTimeColumn] = useState('')
  const [datasetName, setDatasetName] = useState('')
  const [dragging, setDragging] = useState(false)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<{ message: string; details: Problem[] } | null>(null)

  const fail = (name: string, err: any) =>
    setUploadError({
      message: `${name} could not be imported`,
      details:
        Array.isArray(err?.details) && err.details.length > 0
          ? err.details
          : [{ row: 'Whole file', problem: err?.message || 'The file could not be read' }]
    })

  const handleFileSelected = async (selected: File) => {
    setFile(selected)
    setColumns([])
    setDatasetName(selected.name.replace(/\.[^/.]+$/, ''))
    setUploadError(null)
    setIsLoadingPreview(true)

    const formData = new FormData()
    formData.append('file', selected)
    try {
      const preview = await api.datasets.preview(formData)
      const match = (names: string[]) => preview.columns.find((c: string) => names.includes(c.toLowerCase())) || ''
      setColumns(preview.columns)
      setPreviewRows(preview.rows)
      setTotalRows(preview.total_rows ?? preview.rows.length)
      setTextColumn(match(TEXT_NAMES) || preview.columns[0] || '')
      setLabelColumn(match(LABEL_NAMES))
      setTimeColumn(match(TIME_NAMES))
    } catch (err: any) {
      fail(selected.name, err)
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const handleConfirmImport = async () => {
    if (!file || !textColumn) return
    setIsUploading(true)
    setUploadError(null)

    const formData = new FormData()
    formData.append('file', file)
    formData.append('name', datasetName || file.name)
    formData.append('text_column', textColumn)
    if (labelColumn) formData.append('label_column', labelColumn)
    if (timeColumn) formData.append('time_column', timeColumn)

    try {
      const created = await api.datasets.upload(formData)
      queryClient.invalidateQueries({ queryKey: ['datasets'] })
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] })
      toast(`Imported ${datasetName || file.name}`)
      navigate(created?.id ? `/datasets?id=${created.id}` : '/datasets')
    } catch (err: any) {
      fail(file.name, err)
    } finally {
      setIsUploading(false)
    }
  }

  const handleDownloadErrorReport = async () => {
    if (!uploadError) return
    let blob: Blob
    try {
      blob = await api.datasets.downloadErrorReport(uploadError.details)
    } catch {
      const lines = uploadError.details.map((d) => `"${d.row}","${d.problem}"`)
      blob = new Blob([['row,problem', ...lines].join('\n')], { type: 'text/csv' })
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${file?.name || 'dataset'}_validation_errors.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const resetForm = () => {
    setFile(null)
    setColumns([])
    setPreviewRows([])
    setUploadError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const step = isUploading ? 2 : columns.length ? 1 : 0

  return (
    <div className="grid max-xl:grid-rows-[auto_1fr] xl:grid-cols-[17rem_minmax(0,1fr)] gap-x-10 gap-y-6 flex-1">
      <ol className="grid md:grid-cols-3 xl:grid-cols-1 gap-x-6 gap-y-5 xl:gap-y-8 content-start xl:pt-4">
        {STEPS.map((s, i) => (
          <li key={s.title} aria-current={i === step ? 'step' : undefined} className="flex gap-3.5">
            <span
              className={`num shrink-0 grid place-items-center w-8 h-8 rounded-full font-semibold transition-colors duration-300 ${
                i < step ? 'bg-pos/20 text-[#5fdcb2]' : i === step ? 'bg-accent text-white' : 'bg-white/8 text-muted'
              }`}
            >
              {i < step ? <Check size={16} /> : i + 1}
            </span>
            <span>
              <span className={`block text-base font-semibold ${i > step ? 'text-soft' : 'text-fg'}`}>{s.title}</span>
              <span className="block mt-0.5 text-muted">{s.note}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-5 min-w-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.json,.txt,.xlsx"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFileSelected(e.target.files[0])}
        />

        {uploadError ? (
          <Panel className="swap-in flex-1">
            <h2 className="text-xl font-bold text-[#ff9d8d]">Upload failed</h2>
            <p className="mt-1 text-soft">{uploadError.message}</p>
            <div className="mt-5 -mx-4 overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="w-36">Row</th>
                    <th>Problem</th>
                  </tr>
                </thead>
                <tbody>
                  {uploadError.details.map((d, i) => (
                    <tr key={i}>
                      <td className="num">{d.row}</td>
                      <td className="text-soft">{d.problem}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-auto pt-6 flex flex-wrap gap-3">
              <button type="button" onClick={resetForm} className="btn btn-primary">
                Choose another file
              </button>
              {columns.length > 0 && (
                <button type="button" onClick={() => setUploadError(null)} className="btn btn-quiet">
                  Fix column mapping
                </button>
              )}
              <button type="button" onClick={handleDownloadErrorReport} className="btn btn-quiet">
                <Download size={16} /> Download error report
              </button>
            </div>
          </Panel>
        ) : (
          <>
            <button
              type="button"
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                if (e.dataTransfer.files[0]) handleFileSelected(e.dataTransfer.files[0])
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed transition-[background-color,border-color] duration-200 flex items-center justify-center gap-5 text-left ${
                file && !isLoadingPreview ? 'px-6 py-5' : 'flex-1 min-h-80 flex-col text-center! px-6 py-12'
              } ${dragging ? 'border-accent-soft bg-accent/25' : 'border-band-line bg-band hover:border-accent hover:bg-[#17204a]'}`}
            >
              <span
                className={`grid place-items-center w-14 h-14 rounded-2xl bg-accent text-white transition-transform duration-300 ease-out-expo ${
                  dragging ? '-translate-y-2' : ''
                }`}
              >
                {file ? <FileText size={26} /> : <FileUp size={26} />}
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-semibold break-words">
                  {file ? file.name : dragging ? 'Drop to add this file' : 'Drop a file here, or click to browse'}
                </span>
                <span className="block text-accent-soft">
                  {isLoadingPreview
                    ? 'Reading columns and rows...'
                    : file
                      ? `${(file.size / 1024).toFixed(1)} KB, ${totalRows.toLocaleString()} rows. Click to replace.`
                      : 'UTF-8 text works best'}
                </span>
              </span>
            </button>

            {isLoadingPreview && <SkeletonRows rows={3} />}

            {columns.length > 0 && (
              <Panel className="swap-in flex-1">
                <div className="grid sm:grid-cols-2 2xl:grid-cols-4 gap-4">
                  <Field label="Dataset name">
                    <input type="text" value={datasetName} onChange={(e) => setDatasetName(e.target.value)} className="field" />
                  </Field>
                  <Field label="Text column">
                    <select value={textColumn} onChange={(e) => setTextColumn(e.target.value)} className="field">
                      {columns.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Label column (optional)">
                    <select value={labelColumn} onChange={(e) => setLabelColumn(e.target.value)} className="field">
                      <option value="">None</option>
                      {columns.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Time column (optional)">
                    <select value={timeColumn} onChange={(e) => setTimeColumn(e.target.value)} className="field">
                      <option value="">None</option>
                      {columns.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                </div>

                <h2 className="panel-title mt-7 mb-1">First {previewRows.length} rows</h2>
                <div className="-mx-4 overflow-x-auto">
                  <table className="tbl min-w-[34rem]">
                    <thead>
                      <tr>
                        <th>{textColumn}</th>
                        {labelColumn && <th>{labelColumn}</th>}
                        {timeColumn && <th>{timeColumn}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map((row, i) => (
                        <tr key={i}>
                          <td>
                            <Voice text={String(row[textColumn] ?? '')} />
                          </td>
                          {labelColumn && <td className="text-soft whitespace-nowrap">{pretty(String(row[labelColumn] ?? ''))}</td>}
                          {timeColumn && (
                            <td className="num text-muted whitespace-nowrap">{formatDate(String(row[timeColumn] ?? ''))}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-auto pt-6 flex flex-wrap justify-end gap-3">
                  <button type="button" onClick={() => navigate('/datasets')} className="btn btn-quiet">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={isUploading || !textColumn}
                    className="btn btn-primary"
                  >
                    {isUploading ? 'Importing...' : `Import ${totalRows.toLocaleString()} rows`}
                  </button>
                </div>
              </Panel>
            )}
          </>
        )}
      </div>
    </div>
  )
}
