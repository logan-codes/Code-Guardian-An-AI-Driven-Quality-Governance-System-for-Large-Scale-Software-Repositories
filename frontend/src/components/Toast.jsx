import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import Icon from './icons'

const ToastContext = createContext(null)

const KINDS = {
  success: { icon: 'checkCircle', color: 'var(--pass)', title: 'Success' },
  error: { icon: 'xCircle', color: 'var(--fail)', title: 'Error' },
  warning: { icon: 'alert', color: 'var(--review)', title: 'Heads up' },
  info: { icon: 'info', color: 'var(--accent)', title: 'Info' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(0)

  const dismiss = useCallback(id => setToasts(ts => ts.filter(t => t.id !== id)), [])

  const push = useCallback((kind, message, opts = {}) => {
    const id = ++nextId.current
    setToasts(ts => [...ts.slice(-3), { id, kind, message, title: opts.title }])
    setTimeout(() => dismiss(id), opts.duration ?? (kind === 'error' ? 6000 : 3500))
    return id
  }, [dismiss])

  const api = useMemo(() => ({
    success: (m, o) => push('success', m, o),
    error: (m, o) => push('error', m, o),
    warning: (m, o) => push('warning', m, o),
    info: (m, o) => push('info', m, o),
    dismiss,
  }), [push, dismiss])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map(t => {
          const k = KINDS[t.kind] || KINDS.info
          return (
            <div key={t.id} className="toast" style={{ '--toast-color': k.color }}>
              <span className="toast-icon"><Icon name={k.icon} size={18} /></span>
              <div style={{ minWidth: 0 }}>
                <div className="toast-title">{t.title || k.title}</div>
                {t.message && <div className="toast-msg">{t.message}</div>}
              </div>
              <button className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
                <Icon name="x" size={14} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

/** toast.success(msg) / toast.error(msg) / toast.warning(msg) / toast.info(msg) */
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
