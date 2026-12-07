import React, { createContext, useCallback, useContext, useRef, useState } from 'react'
import { CircleCheck, CircleAlert } from 'lucide-react'

type Tone = 'ok' | 'error'
type ToastItem = { id: number; text: string; tone: Tone }

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {})

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const push = useCallback((text: string, tone: Tone = 'ok') => {
    const id = nextId.current++
    setItems((prev) => [...prev.slice(-2), { id, text, tone }])
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4500)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 inset-x-4 sm:left-auto sm:right-6 z-50 flex flex-col items-end gap-2 pointer-events-none">
        {items.map((t) => (
          <div
            key={t.id}
            className="swap-in flex items-center gap-2.5 max-w-md px-4 py-3 rounded-xl bg-raised text-fg shadow-[0_18px_40px_-16px_rgb(0_0_0/0.9)]"
          >
            {t.tone === 'ok' ? (
              <CircleCheck size={18} className="text-pos shrink-0" />
            ) : (
              <CircleAlert size={18} className="text-neg shrink-0" />
            )}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
