import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { DocumentField } from '../components/DocumentField'
import { Logo } from '../components/Logo'
import { Field, SentimentBadge, Badge, Voice } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { prefersReducedMotion } from '../lib/format'

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'priya.nair@northwind.io', password: 'Password123!' },
  { role: 'Data scientist', email: 'scientist@example.com', password: 'Scientist123!' },
  { role: 'Analyst', email: 'analyst@example.com', password: 'Analyst123!' },
  { role: 'Reviewer', email: 'reviewer@example.com', password: 'Reviewer123!' },
  { role: 'Manager', email: 'manager@example.com', password: 'Manager123!' }
]

const SAMPLES = [
  {
    text: 'Refund still not received after 10 business days. This is the third time this happened.',
    entities: [
      { text: '10 business days', label: 'DATE' },
      { text: 'third', label: 'ORDINAL' }
    ],
    sentiment: 'negative',
    label: 'Billing'
  },
  {
    text: 'Delivery driver was extremely polite and arrived an hour early on Tuesday.',
    entities: [
      { text: 'an hour', label: 'TIME' },
      { text: 'Tuesday', label: 'DATE' }
    ],
    sentiment: 'positive',
    label: 'Delivery'
  },
  {
    text: 'Charged twice for my March subscription plan. Could someone contact me?',
    entities: [{ text: 'March', label: 'DATE' }],
    sentiment: 'negative',
    label: 'Billing'
  }
]

const FIELD = [
  { key: 'neg', label: 'Negative', share: 46, color: '#f0705c', note: '' },
  { key: 'neu', label: 'Neutral', share: 20, color: '#8f9ab0', note: '' },
  { key: 'pos', label: 'Positive', share: 34, color: '#22b183', note: '' }
]

export const Login: React.FC = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState(DEMO_ACCOUNTS[0].email)
  const [password, setPassword] = useState(DEMO_ACCOUNTS[0].password)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sample, setSample] = useState(0)

  useEffect(() => {
    if (prefersReducedMotion()) return
    const id = setInterval(() => {
      if (!document.hidden) setSample((s) => (s + 1) % SAMPLES.length)
    }, 5500)
    return () => clearInterval(id)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.message || 'Incorrect email or password. Check both and try again.')
    } finally {
      setLoading(false)
    }
  }

  const current = SAMPLES[sample]

  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.35fr_1fr] bg-page">
      <section className="order-2 lg:order-1 bg-band px-6 sm:px-10 xl:px-16 py-10 lg:py-12 flex flex-col gap-10 justify-between">
        <div className="hidden lg:block">
          <Logo />
        </div>

        <div>
          <p className="max-w-[17ch] text-3xl xl:text-[2.75rem] leading-[1.08] font-bold tracking-tight text-balance mb-8">
            Read every message your customers send.
          </p>
          <DocumentField total={700} groups={FIELD} height={210} label="Illustration of messages sorted by sentiment" />
        </div>

        <figure className="min-h-40">
          <blockquote key={sample} className="swap-in">
            <Voice text={current.text} entities={current.entities} className="block max-w-[46ch] text-lg xl:text-xl text-fg" />
            <span className="mt-4 flex flex-wrap gap-2">
              <SentimentBadge label={current.sentiment} />
              <Badge tone="accent">{current.label}</Badge>
              <Badge>
                {current.entities.length} {current.entities.length === 1 ? 'entity' : 'entities'}
              </Badge>
            </span>
          </blockquote>
          <figcaption className="mt-4 text-[0.8125rem] text-accent-soft">Sample messages</figcaption>
        </figure>
      </section>

      <section className="order-1 lg:order-2 flex items-center justify-center px-6 sm:px-10 py-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-10">
            <Logo />
          </div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">Welcome back</h1>
          <p className="mt-1.5 mb-8 text-muted">Sign in to analyze and classify your text data.</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <Field label="Email">
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
              />
            </Field>
            <Field label="Password">
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                aria-invalid={!!error}
                onChange={(e) => setPassword(e.target.value)}
                className="field aria-invalid:border-neg"
              />
            </Field>
            {error && (
              <p role="alert" className="swap-in -mt-2 text-[#ff9d8d]">
                {error}
              </p>
            )}
            <button type="submit" disabled={loading} className="btn btn-primary w-full min-h-11">
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <details className="group mt-6">
            <summary className="flex items-center gap-1.5 list-none text-muted hover:text-fg transition-colors">
              Use a demo account
              <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-2 -mx-3">
              {DEMO_ACCOUNTS.map((a) => (
                <li key={a.email}>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(a.email)
                      setPassword(a.password)
                      setError(null)
                    }}
                    className={`w-full flex justify-between gap-4 px-3 py-2 rounded-lg text-left hover:bg-white/5 transition-colors ${
                      email === a.email ? 'bg-white/5' : ''
                    }`}
                  >
                    <span className="font-medium">{a.role}</span>
                    <span className="text-muted truncate">{a.email}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </section>
    </div>
  )
}
