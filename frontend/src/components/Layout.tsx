import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ListChecks, LogOut, Menu, Search, X } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { initials, pretty } from '../lib/format'
import { CommandPalette } from './CommandPalette'
import { Logo } from './Logo'
import { NAV_ITEMS } from './nav'
import { PageSkeleton } from './ui'

const TITLES: [string, string][] = [
  ['/admin/graph', 'Insight Graph'],
  ['/graph', 'Insight Graph'],
  ['/dashboard', 'Dashboard'],
  ['/datasets/upload', 'Upload data'],
  ['/datasets', 'Datasets'],
  ['/analysis', 'Semantic analysis'],
  ['/classify', 'Classify text'],
  ['/models/evaluate', 'Model evaluation'],
  ['/models', 'Train model'],
  ['/predict', 'Predict trends'],
  ['/review', 'Review feedback'],
  ['/reports', 'Reports'],
  ['/admin/models', 'Models and settings'],
  ['/admin', 'Users']
]

export const Layout: React.FC = () => {
  const { user, logout, hasRole } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const [thumb, setThumb] = useState<{ y: number; h: number } | null>(null)

  const items = NAV_ITEMS.filter((n) => hasRole(...n.roles))
  const navPath = pathname === '/admin/graph' ? '/graph' : pathname
  const canReview = hasRole('reviewer', 'analyst', 'data_scientist')
  const title = TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? 'InsightText'

  const { data: models } = useQuery({ queryKey: ['models'], queryFn: () => api.models.list() })
  const deployed = models?.find((m: any) => m.status === 'deployed')

  const { data: lowConfidence } = useQuery({
    queryKey: ['predictionsReview', true],
    queryFn: () => api.feedback.listPredictions(true),
    enabled: canReview
  })
  const waiting = (lowConfidence || []).filter((p: any) => !p.has_feedback).length

  useLayoutEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('[data-active="true"]')
    setThumb(el ? { y: el.offsetTop, h: el.offsetHeight } : null)
  }, [pathname, items.length])

  useEffect(() => {
    setMenuOpen(false)
    mainRef.current?.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="flex h-dvh overflow-hidden bg-page">
      {menuOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <aside
        id="main-menu"
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 bg-rail flex flex-col overflow-y-auto px-3 py-5 transition-[transform,visibility] duration-300 ease-out-expo motion-reduce:transition-none lg:visible lg:translate-x-0 ${
          menuOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between pl-3 mb-6">
          <Link to="/dashboard" className="rounded-md">
            <Logo />
          </Link>
          <button type="button" className="btn-icon lg:hidden" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <nav ref={navRef} aria-label="Main" className="relative flex flex-col gap-0.5">
          {thumb && (
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 rounded-[10px] bg-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.18)] transition-transform duration-300 ease-out-expo motion-reduce:transition-none"
              style={{ height: thumb.h, transform: `translateY(${thumb.y}px)` }}
            />
          )}
          {items.map((item, i) => {
            const active = navPath.startsWith(item.path)
            const startsAdmin = item.admin && !items[i - 1]?.admin
            return (
              <React.Fragment key={item.path}>
                {startsAdmin && <div className="px-3 pt-5 pb-1.5 text-[0.8125rem] text-muted">Admin</div>}
                <NavLink
                  to={item.path}
                  data-active={active}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-[10px] font-medium transition-colors ${
                    active ? 'text-white' : 'text-muted hover:text-fg hover:bg-white/5'
                  }`}
                >
                  <item.icon size={18} strokeWidth={1.9} />
                  {item.label}
                </NavLink>
              </React.Fragment>
            )
          })}
        </nav>

        <div className="mt-auto pt-6 flex flex-col gap-2">
          {deployed && (
            <Link
              to={`/models/evaluate?id=${deployed.id}`}
              className="block px-3 py-3 rounded-xl bg-white/5 hover:bg-white/9 transition-colors"
            >
              <span className="flex items-center gap-2 text-[0.8125rem] text-muted">
                <span className="w-2 h-2 rounded-full bg-pos" />
                Model in use
              </span>
              <span className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="truncate font-medium text-fg">
                  {deployed.name} {deployed.version}
                </span>
                {deployed.metrics?.f1 != null && (
                  <span className="num text-[0.8125rem] text-soft shrink-0">F1 {deployed.metrics.f1.toFixed(2)}</span>
                )}
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-[10px] font-medium text-muted hover:text-fg hover:bg-white/5 transition-colors"
          >
            <LogOut size={18} strokeWidth={1.9} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 shrink-0 flex items-center gap-1.5 sm:gap-3 px-4 sm:px-6 xl:px-8 bg-band">
          <button
            type="button"
            className="btn-icon -ml-2 lg:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={20} />
          </button>
          <h1 className="flex-1 min-w-0 truncate text-[1.0625rem] min-[420px]:text-xl sm:text-[1.375rem] font-bold tracking-tight">{title}</h1>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            className="flex items-center gap-2.5 h-10 px-2.5 md:px-3 md:w-72 rounded-[10px] bg-black/25 text-muted hover:text-fg hover:bg-black/40 transition-colors"
          >
            <Search size={17} />
            <span className="hidden md:inline flex-1 text-left">Search or jump to</span>
            <kbd className="hidden md:inline font-sans text-[0.8125rem]">Ctrl K</kbd>
          </button>

          {canReview && (
            <Link
              to="/review"
              aria-label={`${waiting} predictions waiting for review`}
              title={`${waiting} predictions waiting for review`}
              className="flex items-center gap-2 h-10 px-2 sm:px-3 rounded-[10px] text-soft hover:bg-black/25 transition-colors"
            >
              <ListChecks size={18} />
              <span className="num font-semibold">{waiting}</span>
            </Link>
          )}

          <div className="flex items-center gap-3 pl-1">
            <div className="w-9 h-9 rounded-full bg-accent text-white grid place-items-center font-bold text-[0.8125rem]">
              {initials(user?.name)}
            </div>
            <div className="hidden xl:block leading-tight">
              <div className="font-semibold">{user?.name || 'User'}</div>
              <div className="text-[0.8125rem] text-muted">{pretty(user?.role)}</div>
            </div>
          </div>
        </header>

        <main ref={mainRef} className="flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 xl:px-8 py-6">
          <Suspense fallback={<PageSkeleton />}>
            <div key={pathname} className="page-in min-h-full flex flex-col">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>

      {searchOpen && <CommandPalette onClose={() => setSearchOpen(false)} />}
    </div>
  )
}
