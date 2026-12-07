import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Database, FlaskConical, Search, TrendingUp, type LucideIcon } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { NAV_ITEMS } from './nav'

type Entry = { key: string; label: string; detail: string; icon: LucideIcon; to: string }

export const CommandPalette: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const navigate = useNavigate()
  const { hasRole } = useAuth()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)

  const { data: datasets } = useQuery({ queryKey: ['datasets'], queryFn: () => api.datasets.list() })
  const { data: models } = useQuery({ queryKey: ['models'], queryFn: () => api.models.list() })

  useEffect(() => {
    const el = dialogRef.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase()
    const all: Entry[] = [
      ...NAV_ITEMS.filter((n) => hasRole(...n.roles)).map((n) => ({
        key: n.path,
        label: n.label,
        detail: 'Page',
        icon: n.icon,
        to: n.path
      })),
      ...(datasets || []).map((d: any) => ({
        key: d.id,
        label: d.name,
        detail: `Dataset, ${d.row_count.toLocaleString()} rows`,
        icon: Database,
        to: `/datasets?id=${d.id}`
      })),
      ...(models || []).map((m: any) => ({
        key: m.id,
        label: `${m.name} ${m.version}`,
        detail: `Model, ${m.algorithm}`,
        icon: FlaskConical,
        to: `/models/evaluate?id=${m.id}`
      }))
    ]
    const hits = q ? all.filter((e) => `${e.label} ${e.detail}`.toLowerCase().includes(q)) : all
    if (q && hasRole('analyst', 'data_scientist', 'manager')) {
      hits.push({
        key: 'predict',
        label: `Predict a label for “${query.trim()}”`,
        detail: 'Run model',
        icon: TrendingUp,
        to: `/predict?q=${encodeURIComponent(query.trim())}`
      })
    }
    return hits
  }, [query, datasets, models, hasRole])

  const open = (entry?: Entry) => {
    if (!entry) return
    onClose()
    navigate(entry.to)
  }

  const move = (next: number) => {
    const i = (next + entries.length) % (entries.length || 1)
    setCursor(i)
    document.getElementById(`cmd-${i}`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Search"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      className="sheet w-[calc(100%-2rem)] max-w-xl mt-[12dvh] mb-auto rounded-2xl bg-panel overflow-hidden shadow-[0_40px_80px_-30px_rgb(0_0_0/0.95)]"
    >
      <div className="flex items-center gap-3 px-5 border-b border-line">
        <Search size={18} className="text-muted shrink-0" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-list"
          aria-activedescendant={`cmd-${cursor}`}
          aria-label="Search pages, datasets and models"
          placeholder="Find a page, dataset or model"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setCursor(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              move(cursor + (e.key === 'ArrowDown' ? 1 : -1))
            }
            if (e.key === 'Enter') {
              e.preventDefault()
              open(entries[cursor])
            }
          }}
          className="flex-1 min-w-0 py-4 bg-transparent text-base outline-none"
        />
      </div>
      <ul id="cmd-list" role="listbox" aria-label="Results" className="max-h-[50dvh] overflow-y-auto p-2">
        {entries.length === 0 && <li className="px-3 py-6 text-center text-muted">Nothing matches “{query}”</li>}
        {entries.map((e, i) => (
          <li
            key={e.key}
            id={`cmd-${i}`}
            role="option"
            aria-selected={i === cursor}
            onMouseMove={() => setCursor(i)}
            onClick={() => open(e)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer ${
              i === cursor ? 'bg-accent text-white' : 'text-soft'
            }`}
          >
            <e.icon size={17} className="shrink-0 opacity-80" />
            <span className="flex-1 min-w-0 truncate font-medium">{e.label}</span>
            <span className={`shrink-0 text-[0.8125rem] ${i === cursor ? 'text-white' : 'text-muted'}`}>{e.detail}</span>
          </li>
        ))}
      </ul>
    </dialog>
  )
}
