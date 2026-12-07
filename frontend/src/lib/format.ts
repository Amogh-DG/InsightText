export const SENTIMENT_COLORS: Record<string, string> = {
  Negative: '#f0705c',
  Neutral: '#8f9ab0',
  Positive: '#22b183'
}

// Fixed order, checked for colour-blind separation on the dark surfaces.
export const SERIES_COLORS = ['#6a83ff', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23']

export const TARGET_F1 = 0.85

export const pretty = (label?: string | null) => {
  if (!label) return ''
  const s = label.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const formatDate = (value?: string | null, withYear = true) => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {})
  })
}

export const initials = (name?: string) => {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase()
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
