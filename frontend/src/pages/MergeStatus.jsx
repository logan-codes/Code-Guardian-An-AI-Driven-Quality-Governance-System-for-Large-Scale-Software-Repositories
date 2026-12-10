import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getReports } from '../api'
import { Badge, Card, PageTitle, Empty, ErrorState, Meter, StatCard, Btn, PageSkeleton, clickable } from '../components/ui'
import Icon from '../components/icons'

const FILTERS = ['All', 'PASS', 'REVIEW', 'FAIL']
const SUMMARY = [
  { d: 'PASS', label: 'Passed', icon: 'checkCircle', color: 'var(--pass)' },
  { d: 'REVIEW', label: 'Needs review', icon: 'eye', color: 'var(--review)' },
  { d: 'FAIL', label: 'Blocked', icon: 'xCircle', color: 'var(--fail)' },
]

export default function MergeStatus() {
  const [reports, setReports] = useState(null)
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  function load() {
    setError(null)
    getReports().then(setReports).catch(e => setError(e.message))
  }

  useEffect(load, [])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!reports) return <PageSkeleton stats={3} rows={8} />

  const count = d => (d === 'All' ? reports.length : reports.filter(r => r.decision === d).length)
  const q = search.toLowerCase()
  const filtered = reports.filter(r => {
    const matchFilter = filter === 'All' || r.decision === filter
    const matchSearch = !q ||
      r.pr_id.toLowerCase().includes(q) ||
      r.author.toLowerCase().includes(q) ||
      r.repo_name.toLowerCase().includes(q)
    return matchFilter && matchSearch
  })

  return (
    <div>
      <PageTitle
        sub="All evaluated pull requests and their merge gate decisions."
        actions={<Btn variant="ghost" icon="refresh" onClick={() => { setReports(null); load() }}>Refresh</Btn>}
      >
        Merge Gate Status
      </PageTitle>

      <div className="stat-grid">
        {SUMMARY.map(s => (
          <div
            key={s.d}
            {...clickable(() => setFilter(f => (f === s.d ? 'All' : s.d)))}
            aria-pressed={filter === s.d}
            style={{ borderRadius: 'var(--radius-lg)', outline: filter === s.d ? `2px solid ${s.color}` : 'none', outlineOffset: 2 }}
          >
            <StatCard label={s.label} value={count(s.d)} icon={s.icon} color={s.color}
              sub={filter === s.d ? 'Filter active · click to clear' : 'Click to filter'} />
          </div>
        ))}
      </div>

      <div className="row wrap" style={{ gap: 12, marginBottom: 16 }}>
        <div className="segmented" role="tablist" aria-label="Filter by decision">
          {FILTERS.map(f => (
            <button key={f} role="tab" aria-selected={filter === f}
              className={`seg-btn${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>
              {f === 'All' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
              <span className="tab-count">{count(f)}</span>
            </button>
          ))}
        </div>
        <div className="input-icon">
          <Icon name="search" size={16} />
          <input
            placeholder="Search by PR ID, author, repo…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Search pull requests"
          />
        </div>
      </div>

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <Empty icon="search" message="No pull requests match the current filter." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {['PR', 'Repo', 'Author', 'Gate summary', 'Coverage', 'Findings', 'Docs', 'Duplicates', 'Decision', ''].map(h => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => {
                  const cov = r.test_metrics?.coverage_pct
                  const covOk = (cov ?? 0) >= (r.test_metrics?.min_required_coverage ?? 80)
                  const dups = r.duplicate_metrics?.duplicate_count ?? 0
                  const findings = r.findings?.length ?? 0
                  return (
                    <tr key={`${r.pr_id}-${i}`} {...clickable(() => navigate(`/status/${encodeURIComponent(r.pr_id)}`))}>
                      <td className="mono" style={{ fontWeight: 600 }}>{r.pr_id}</td>
                      <td>{r.repo_name}</td>
                      <td>
                        <div className="row">
                          <span className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>
                            {(r.author || '?').slice(0, 2).toUpperCase()}
                          </span>
                          {r.author}
                        </div>
                      </td>
                      <td className="muted" style={{ maxWidth: 240, fontSize: 12.5 }}>
                        <span className="truncate" title={r.summary}>{r.summary}</span>
                      </td>
                      <td><Meter value={cov} color={covOk ? 'var(--pass)' : 'var(--fail)'} /></td>
                      <td><span className={`chip ${findings ? 'chip-warn' : 'chip-on'}`}>{findings}</span></td>
                      <td><span className="chip chip-accent">{r.doc_metrics?.generated_drafts_count ?? 0}</span></td>
                      <td><span className={`chip ${dups ? 'chip-danger' : 'chip-on'}`}>{dups}</span></td>
                      <td><Badge decision={r.decision} /></td>
                      <td style={{ color: 'var(--text-dim)' }}><Icon name="chevronRight" size={16} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
