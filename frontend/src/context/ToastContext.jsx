import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react'

const ToastContext = createContext(null)

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const remove = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  const push = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => remove(id), 3200)
  }, [remove])

  const value = useMemo(() => ({
    push,
    success: (m) => push(m, 'success'),
    error: (m) => push(m, 'error'),
    info: (m) => push(m, 'info'),
  }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))]">
        {toasts.map((t) => {
          const Icon = icons[t.type] || Info
          const tone = t.type === 'success' ? 'border-emerald-500/40 text-emerald-200' :
            t.type === 'error' ? 'border-rose-500/40 text-rose-200' : 'border-zinc-700 text-zinc-200'
          return (
            <div key={t.id} className={`glass border ${tone} rounded-lg px-4 py-3 shadow-lg flex items-start gap-3 animate-fade-slide`}>
              <Icon size={18} className="mt-0.5 shrink-0" />
              <div className="text-sm flex-1">{t.message}</div>
              <button onClick={() => remove(t.id)} className="text-zinc-400 hover:text-white">
                <X size={16} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
