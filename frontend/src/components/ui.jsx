export function Badge({ decision }) {
  const map = {
    PASS: { bg: 'var(--pass-bg)', color: 'var(--pass)', border: 'var(--pass)' },
    REVIEW: { bg: 'var(--review-bg)', color: 'var(--review)', border: 'var(--review)' },
    FAIL: { bg: 'var(--fail-bg)', color: 'var(--fail)', border: 'var(--fail)' },
    INFO: { bg: 'var(--accent-bg)', color: 'var(--accent)', border: 'var(--accent)' },
    WARNING: { bg: 'var(--review-bg)', color: 'var(--review)', border: 'var(--review)' },
    ERROR: { bg: 'var(--fail-bg)', color: 'var(--fail)', border: 'var(--fail)' },
  }
  const s = map[decision] || map.INFO
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 10px',
      borderRadius: 20,
      fontSize: 12,
      fontWeight: 700,
      letterSpacing: '0.04em',
      background: s.bg,
      color: s.color,
      border: `1px solid ${s.border}`
    }}>
      {decision}
    </span>
  )
}

export function Card({ children, style }) {
  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      padding: 20,
      ...style
    }}>
      {children}
    </div>
  )
}

export function PageTitle({ children, sub }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h1 style={{ fontSize: 20, fontWeight: 700 }}>{children}</h1>
      {sub && <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: 13 }}>{sub}</p>}
    </div>
  )
}

export function Btn({ children, onClick, variant = 'primary', style, type = 'button', disabled }) {
  const styles = {
    primary: { background: 'var(--accent)', color: '#fff' },
    ghost: { background: 'var(--surface-2)', color: 'var(--text)' },
    danger: { background: 'var(--fail)', color: '#fff' },
    success: { background: 'var(--pass)', color: '#fff' },
  }
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: '8px 16px',
        borderRadius: 'var(--radius-sm)',
        fontWeight: 600,
        fontSize: 13,
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'opacity 0.15s',
        ...styles[variant],
        ...style
      }}
    >
      {children}
    </button>
  )
}

export function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
      <div style={{
        width: 32, height: 32,
        border: '3px solid var(--border)',
        borderTopColor: 'var(--accent)',
        borderRadius: '50%',
        animation: 'spin 0.7s linear infinite'
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

export function Empty({ message = 'No data yet.' }) {
  return (
    <div style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)', fontSize: 13 }}>
      {message}
    </div>
  )
}

export function Tag({ children, color = 'var(--text-muted)' }) {
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: 4,
      background: 'var(--surface-2)',
      border: '1px solid var(--border)',
      fontSize: 11,
      color,
      fontFamily: "'JetBrains Mono', monospace",
    }}>
      {children}
    </span>
  )
}
