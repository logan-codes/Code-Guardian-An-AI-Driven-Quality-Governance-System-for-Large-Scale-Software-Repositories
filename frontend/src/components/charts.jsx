// Lightweight SVG charts themed through CSS variables (no chart library).
import { useId } from 'react'

/** Ring chart. segments: [{ label, value, color }] */
export function DonutChart({ segments, size = 168, thickness = 18, centerValue, centerLabel }) {
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  const total = segments.reduce((s, x) => s + x.value, 0)
  const gap = total > 0 && segments.filter(s => s.value > 0).length > 1 ? 3 : 0
  let offset = 0

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img"
      aria-label={segments.map(s => `${s.label}: ${s.value}`).join(', ')}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
      {total > 0 && segments.map(s => {
        if (!s.value) return null
        const len = (s.value / total) * c
        const el = (
          <circle key={s.label}
            cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke={s.color} strokeWidth={thickness} strokeLinecap="butt"
            strokeDasharray={`${Math.max(len - gap, 0.5)} ${c}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dasharray 0.6s ease' }}
          >
            <title>{`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}</title>
          </circle>
        )
        offset += len
        return el
      })}
      <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle"
        style={{ fontSize: 28, fontWeight: 700, fill: 'var(--text)', letterSpacing: '-0.03em' }}>
        {centerValue ?? total}
      </text>
      {centerLabel && (
        <text x="50%" y="64%" textAnchor="middle" dominantBaseline="middle"
          style={{ fontSize: 11, fill: 'var(--text-dim)', fontWeight: 500 }}>
          {centerLabel}
        </text>
      )}
    </svg>
  )
}

const W = 600
const PAD = { l: 34, r: 12, t: 14, b: 24 }

function Frame({ height, max, ticks, children, labels }) {
  const ih = height - PAD.t - PAD.b
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} role="img" style={{ display: 'block', overflow: 'visible' }}>
      {ticks.map(t => {
        const y = PAD.t + ih - (t / max) * ih
        return (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} className="chart-grid" strokeDasharray={t === 0 ? '' : '3 4'} />
            <text x={PAD.l - 8} y={y} textAnchor="end" dominantBaseline="middle" className="chart-axis">{t}</text>
          </g>
        )
      })}
      {labels}
      {children}
    </svg>
  )
}

function xFor(i, n) {
  const iw = W - PAD.l - PAD.r
  return n <= 1 ? PAD.l + iw / 2 : PAD.l + (i / (n - 1)) * iw
}

/**
 * Line + area chart on a 0..max scale.
 * points: [{ label, value }] (chronological); threshold: optional dashed reference line.
 */
export function LineChart({ points, max = 100, height = 200, color = 'var(--accent)', threshold, thresholdLabel, unit = '' }) {
  const gid = useId().replace(/:/g, '')
  const ih = height - PAD.t - PAD.b
  const n = points.length
  const yFor = v => PAD.t + ih - (Math.max(0, Math.min(v, max)) / max) * ih
  const coords = points.map((p, i) => [xFor(i, n), yFor(p.value)])
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ')
  const area = n ? `${line} L${coords[n - 1][0]},${PAD.t + ih} L${coords[0][0]},${PAD.t + ih} Z` : ''
  const ticks = [0, max * 0.25, max * 0.5, max * 0.75, max].map(Math.round)
  const every = Math.max(1, Math.ceil(n / 8))

  return (
    <Frame height={height} max={max} ticks={ticks}
      labels={points.map((p, i) => (i % every === 0 || i === n - 1) && (
        <text key={i} x={xFor(i, n)} y={height - 6} textAnchor="middle" className="chart-axis">{p.label}</text>
      ))}
    >
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {threshold != null && (
        <g>
          <line x1={PAD.l} x2={W - PAD.r} y1={yFor(threshold)} y2={yFor(threshold)}
            stroke="var(--review)" strokeWidth="1.5" strokeDasharray="6 5" />
          <text x={W - PAD.r} y={yFor(threshold) - 6} textAnchor="end" className="chart-axis" style={{ fill: 'var(--review)', fontWeight: 600 }}>
            {thresholdLabel ?? `min ${threshold}${unit}`}
          </text>
        </g>
      )}
      {n > 1 && <path d={area} fill={`url(#${gid})`} />}
      {n > 1 && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {coords.map(([x, y], i) => {
        const below = threshold != null && points[i].value < threshold
        return (
          <circle key={i} cx={x} cy={y} r="4.5" fill="var(--surface)" stroke={below ? 'var(--fail)' : color} strokeWidth="2.5">
            <title>{`${points[i].label}: ${points[i].value}${unit}`}</title>
          </circle>
        )
      })}
    </Frame>
  )
}

/** Vertical bar chart. points: [{ label, value, color? }] */
export function BarChart({ points, height = 200, color = 'var(--accent)' }) {
  const ih = height - PAD.t - PAD.b
  const n = points.length
  const rawMax = Math.max(1, ...points.map(p => p.value))
  const max = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max]
  const iw = W - PAD.l - PAD.r
  const slot = iw / Math.max(n, 1)
  const bw = Math.min(34, slot * 0.6)
  const every = Math.max(1, Math.ceil(n / 8))

  return (
    <Frame height={height} max={max} ticks={ticks}
      labels={points.map((p, i) => (i % every === 0 || i === n - 1) && (
        <text key={i} x={PAD.l + slot * i + slot / 2} y={height - 6} textAnchor="middle" className="chart-axis">{p.label}</text>
      ))}
    >
      {points.map((p, i) => {
        const h = (p.value / max) * ih
        const x = PAD.l + slot * i + (slot - bw) / 2
        return (
          <rect key={i} x={x} y={PAD.t + ih - h} width={bw} height={Math.max(h, p.value ? 2 : 0)} rx="5"
            fill={p.color || color} opacity="0.9">
            <title>{`${p.label}: ${p.value}`}</title>
          </rect>
        )
      })}
    </Frame>
  )
}
