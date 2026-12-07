import React, { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Search, Trash2, UserPlus } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { Badge, Band, Empty, Field, Modal, Panel, SkeletonRows } from '../components/ui'
import { formatDate, initials, pretty } from '../lib/format'

const ROLES = [
  { value: 'admin', label: 'Admin', can: 'Full access' },
  { value: 'data_scientist', label: 'Data scientist', can: 'Train, evaluate and deploy models' },
  { value: 'analyst', label: 'Analyst', can: 'Upload, analyze and classify' },
  { value: 'reviewer', label: 'Reviewer', can: 'Check and correct labels' },
  { value: 'manager', label: 'Manager', can: 'Read dashboards and reports' }
]

export const AdminUsers: React.FC = () => {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingUserId, setEditingUserId] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('analyst')
  const [password, setPassword] = useState('Password123!')

  const { data: users, isLoading } = useQuery({ queryKey: ['adminUsers'], queryFn: () => api.users.list() })

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingUserId(null)
  }
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['adminUsers'] })
  const onError = (err: any) => toast(err?.message || 'The change was not saved', 'error')

  const createMutation = useMutation({
    mutationFn: () => api.users.create({ name, email, role, password }),
    onSuccess: () => {
      toast(`Added ${name}`)
      refresh()
      closeModal()
    },
    onError
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: any }) => api.users.update(id, body),
    onSuccess: () => {
      refresh()
      closeModal()
    },
    onError
  })
  const deleteMutation = useMutation({ mutationFn: (id: string) => api.users.delete(id), onSuccess: refresh, onError })

  const openAdd = () => {
    setEditingUserId(null)
    setName('')
    setEmail('')
    setRole('analyst')
    setPassword('Password123!')
    setIsModalOpen(true)
  }
  const openEdit = (u: any) => {
    setEditingUserId(u.id)
    setName(u.name)
    setEmail(u.email)
    setRole(u.role)
    setIsModalOpen(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingUserId) updateMutation.mutate({ id: editingUserId, body: { name, email, role } })
    else createMutation.mutate()
  }

  const all: any[] = users || []
  const q = searchTerm.toLowerCase()
  const filtered = all.filter(
    (u) => (!roleFilter || u.role === roleFilter) && [u.name, u.email, u.role].some((v) => v.toLowerCase().includes(q))
  )

  return (
    <div className="flex flex-col gap-6 flex-1">
      <Band className="pt-3!">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <p className="text-lg text-accent-soft">
            <span className="num font-semibold text-fg">{all.filter((u) => u.is_active).length}</span> active{' '}
            {all.length !== all.filter((u) => u.is_active).length && `of ${all.length} `}users
          </p>
          <button type="button" onClick={openAdd} className="btn btn-primary">
            <UserPlus size={17} /> Add user
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-x-2 gap-y-1 -mx-3">
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={roleFilter === r.value}
              onClick={() => setRoleFilter((p) => (p === r.value ? null : r.value))}
              className={`flex flex-col px-3 py-3 rounded-xl text-left transition ${
                roleFilter === r.value ? 'bg-accent text-white' : 'hover:bg-white/6'
              } ${roleFilter && roleFilter !== r.value ? 'opacity-60' : ''}`}
            >
              <span className="num block text-3xl font-bold">{all.filter((u) => u.role === r.value).length}</span>
              <span className="block font-semibold">{r.label}</span>
              <span className={`block text-[0.8125rem] ${roleFilter === r.value ? 'text-white' : 'text-accent-soft'}`}>{r.can}</span>
            </button>
          ))}
        </div>
      </Band>

      <Panel flush className="flex-1">
        <div className="p-4">
          <div className="relative max-w-sm">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              aria-label="Search users"
              placeholder="Search by name, email or role"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="field pl-10!"
            />
          </div>
        </div>
        {isLoading ? (
          <SkeletonRows className="p-5" />
        ) : filtered.length === 0 ? (
          <Empty title="No user matches">Clear the search or pick another role.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="hidden md:table-cell">Role</th>
                  <th className="hidden lg:table-cell">Joined</th>
                  <th>Access</th>
                  <th className="text-right!">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="hidden sm:grid place-items-center w-9 h-9 shrink-0 rounded-full bg-accent/25 text-accent-soft text-[0.8125rem] font-bold">
                          {initials(u.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold">{u.name}</span>
                          <span className="block text-muted break-all">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="hidden md:table-cell">
                      <Badge tone={u.role === 'admin' ? 'accent' : 'plain'}>{pretty(u.role)}</Badge>
                    </td>
                    <td className="hidden lg:table-cell num text-muted">{formatDate(u.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={u.is_active}
                        aria-label={`${u.name} can sign in`}
                        onClick={() => updateMutation.mutate({ id: u.id, body: { is_active: !u.is_active } })}
                        className="flex items-center gap-2.5"
                      >
                        <span className={`relative w-9 h-5 rounded-full transition-colors ${u.is_active ? 'bg-pos' : 'bg-white/15'}`}>
                          <span
                            className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform duration-200 ease-out-expo ${
                              u.is_active ? 'translate-x-4' : ''
                            }`}
                          />
                        </span>
                        <span className="hidden sm:inline text-soft">{u.is_active ? 'Active' : 'Inactive'}</span>
                      </button>
                    </td>
                    <td>
                      <span className="flex justify-end">
                        <button type="button" className="btn-icon" aria-label={`Edit ${u.name}`} onClick={() => openEdit(u)}>
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon hover:text-neg!"
                          aria-label={`Remove ${u.name}`}
                          onClick={() => {
                            if (confirm(`Remove user ${u.email}?`)) deleteMutation.mutate(u.id)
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

      {isModalOpen && (
        <Modal title={editingUserId ? 'Edit user' : 'Add user'} onClose={closeModal}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-6 pb-6 overflow-y-auto">
            <Field label="Full name">
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ana Costa" className="field" />
            </Field>
            <Field label="Email">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ana.costa@northwind.io"
                className="field"
              />
            </Field>
            <Field label="Role" hint={ROLES.find((r) => r.value === role)?.can}>
              <select value={role} onChange={(e) => setRole(e.target.value)} className="field">
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
            {!editingUserId && (
              <Field label="Password">
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field"
                />
              </Field>
            )}
            <div className="mt-3 flex justify-end gap-3">
              <button type="button" onClick={closeModal} className="btn btn-quiet">
                Cancel
              </button>
              <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="btn btn-primary">
                {editingUserId ? 'Save changes' : 'Add user'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
