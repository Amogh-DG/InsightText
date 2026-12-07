import React from 'react'

/** Three lines of text, one of them understood. */
export const Logo: React.FC = () => (
  <span className="inline-flex items-center gap-2.5">
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      <rect width="26" height="26" rx="7" fill="#4f6bf5" />
      <g fill="#fff">
        <rect x="6" y="7" width="9" height="2.6" opacity=".55" />
        <rect x="6" y="11.7" width="14" height="2.6" />
        <rect x="6" y="16.4" width="6" height="2.6" opacity=".55" />
      </g>
    </svg>
    <span className="text-lg font-bold tracking-tight text-fg">InsightText</span>
  </span>
)
