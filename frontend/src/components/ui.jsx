import Icon from './icons'

// Props that make a non-button element (row, tree node, chip) clickable AND keyboard-operable.
export function clickable(onActivate) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(e) }
    }
  }
}

// Decision / severity -> colour family used by badges, borders and charts.
export const TONE = {
  PASS: 'pass', REVIEW: 'review', FAIL: 'fail',
  INFO: 'info', WARNING: 'review', ERROR: 'fail',
}
export const toneColor = key => `var(--${TONE[key] === 'info' ? 'accent' : TONE[key] || 'accent'})`

export function Badge({ decision, size }) {
  const tone = TONE[decision] || 'info'
  return <span className={`badge badge-${tone}${size === 'lg' ? ' badge-lg' : ''}`}>{decision}</span>
}

/** Surface container. Optional header via title / icon / sub / action. */
export function Card({ children, style, className = '', hover, accent, title, icon, sub, action, ...rest }) {
  const cls = ['card', hover && 'card-hover', accent && 'card-accent', className].filter(Boolean).join(' ')
  return (
    <div className={cls} style={style} {...rest}>
      {(title || action) && (
        <div className="card-head">
          <div>
            {title && <div className="card-title">{icon && <Icon name={icon} size={16} />}{title}</div>}
            {sub && <div className="card-sub">{sub}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

export function PageTitle({ children, sub, actions }) {
  return (
    <div className="page-title">
      <div>
        <h1>{children}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Btn({
  children, onClick, variant = 'primary', size, icon, loading,
  style, className = '', type = 'button', disabled, ...rest
}) {
  const cls = ['btn', `btn-${variant}`, size && `btn-${size}`, className].filter(Boolean).join(' ')
  return (
    <button type={type} disabled={disabled || loading} onClick={onClick} className={cls} style={style} {...rest}>
      {loading ? <span className="spin" aria-hidden="true" /> : icon && <Icon name={icon} size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  )
}

export function Spinner({ inline }) {
  if (inline) return <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2, display: 'inline-block' }} />
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
      <div className="spinner" role="status" aria-label="Loading" />
    </div>
  )
}

export function Empty({ message = 'No data yet.', icon = 'layers', action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={22} /></div>
      <div>{message}</div>
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="card fade-in" style={{ maxWidth: 520, margin: '48px auto', textAlign: 'center', borderColor: 'var(--fail-border)' }}>
      <div className="empty-icon" style={{ color: 'var(--fail)', background: 'var(--fail-bg)', borderColor: 'var(--fail-border)' }}>
        <Icon name="alert" size={22} />
      </div>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>Something went wrong</div>
      <div className="muted" style={{ fontSize: 13, marginBottom: onRetry ? 18 : 0 }}>{message}</div>
      {onRetry && <Btn variant="ghost" icon="refresh" onClick={onRetry}>Retry</Btn>}
    </div>
  )
}

export function Tag({ children, color }) {
  return <span className="tag" style={color ? { color } : undefined}>{children}</span>
}

/** Inline status message. tone: pass | review | fail | info */
export function Alert({ tone = 'info', children, style }) {
  const icon = { pass: 'checkCircle', review: 'alert', fail: 'xCircle', info: 'info' }[tone]
  return (
    <div className={`alert alert-${tone}`} style={style}>
      <Icon name={icon} size={16} />
      <div style={{ minWidth: 0, wordBreak: 'break-word' }}>{children}</div>
    </div>
  )
}

/** Horizontal progress meter. */
export function Meter({ value, max = 100, color = 'var(--accent)', label }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className="meter" style={{ '--meter-color': color }}>
      <div className="meter-track"><div className="meter-fill" style={{ width: `${pct}%` }} /></div>
      <span className="meter-value" style={{ color }}>{label ?? (value == null ? '—' : `${value}%`)}</span>
    </div>
  )
}

export function StatCard({ label, value, sub, color = 'var(--accent)', icon = 'activity' }) {
  return (
    <div className="card stat-card card-hover" style={{ '--stat-color': color }}>
      <div className="stat-head">
        <span className="stat-label">{label}</span>
        <span className="stat-icon"><Icon name={icon} size={18} /></span>
      </div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

// ---------- Skeleton loaders ----------
export function Skeleton({ width = '100%', height = 14, radius, style }) {
  return <div className="skeleton" style={{ width, height, borderRadius: radius, ...style }} />
}

export function SkeletonStats({ count = 4 }) {
  return (
    <div className="stat-grid">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
            <Skeleton width={90} height={12} />
            <Skeleton width={36} height={36} radius={10} />
          </div>
          <Skeleton width={70} height={28} />
          <Skeleton width={110} height={10} style={{ marginTop: 10 }} />
        </div>
      ))}
    </div>
  )
}

export function SkeletonRows({ rows = 6 }) {
  return (
    <div className="card" style={{ padding: 0 }}>
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}><Skeleton width={160} height={12} /></div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="row" style={{ gap: 16, padding: '14px 16px', borderBottom: i < rows - 1 ? '1px solid var(--border)' : 'none' }}>
          <Skeleton width="16%" height={12} />
          <Skeleton width="22%" height={12} />
          <Skeleton width="30%" height={12} />
          <Skeleton width={64} height={20} radius={999} style={{ marginLeft: 'auto' }} />
        </div>
      ))}
    </div>
  )
}

/** Full-page skeleton: title, stat row, then a table or card list. */
export function PageSkeleton({ stats = 4, rows = 6 }) {
  return (
    <div className="fade-in" aria-busy="true" aria-label="Loading">
      <div style={{ marginBottom: 24 }}>
        <Skeleton width={240} height={24} />
        <Skeleton width={380} height={12} style={{ marginTop: 10, maxWidth: '80%' }} />
      </div>
      {stats > 0 && <SkeletonStats count={stats} />}
      <SkeletonRows rows={rows} />
    </div>
  )
}
