import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getReports } from '../api'
import { Badge, Card, PageTitle, Spinner, Empty } from '../components/ui'

const FILTERS = ['All', 'PASS', 'REVIEW', 'FAIL']

export default function MergeStatus() {
  const [reports, setReports] = useState(null)
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    getReports().then(setReports)
  }, [])

  if (!reports) return <Spinner />

  const filtered = reports.filter(r => {
    const matchFilter = filter === 'All' || r.decision === filter
    const matchSearch = !search ||
      r.pr_id.toLowerCase().includes(search.toLowerCase()) ||
      r.author.toLowerCase().includes(search.toLowerCase()) ||
      r.repo_name.toLowerCase().includes(search.toLowerCase())
    return matchFilter && matchSearch
  })

  return (
    <div>
      <PageTitle sub="All evaluated pull requests and their merge gate decisions.">
        Merge Gate Status
      </PageTitle>

      {/* Summary bar */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        {['PASS', 'REVIEW', 'FAIL'].map(d => {
          const count = reports.filter(r => r.decision === d).length
          const colors = { PASS: 'var(--pass)', REVIEW: 'var(--review)', FAIL: 'var(--fail)' }
          return (
            <div key={d}
              onClick={() => setFilter(f => f === d ? 'All' : d)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 16px', borderRadius: 8, cursor: 'pointer',
                background: filter === d ? `${colors[d]}22` : 'var(--surface)',
                border: `1px solid ${filter === d ? colors[d] : 'var(--border)'}`,
                transition: 'all 0.15s'
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 20, color: colors[d] }}>{count}</span>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{d}</span>
            </div>
          )
        })}
        <div style={{ flex: 1, minWidth: 200 }}>
          <input
            placeholder="Search by PR ID, author, repo..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ height: '100%', minHeight: 42 }}
          />
        </div>
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {FILTERS.map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: '5px 14px', borderRadius: 4, fontSize: 12, fontWeight: 500,
            border: '1px solid var(--border)',
            background: filter === f ? 'var(--accent)' : 'var(--surface)',
            color: filter === f ? '#fff' : 'var(--text-muted)',
            cursor: 'pointer', transition: 'all 0.15s'
          }}>{f} {f === 'All' ? `(${reports.length})` : `(${reports.filter(r => r.decision === f).length})`}</button>
        ))}
      </div>

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <Empty message="No pull requests match the current filter." />
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--surface-2)' }}>
              <tr style={{ color: 'var(--text-muted)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {['PR ID', 'Repo', 'Author', 'Commit Message', 'Coverage', 'Findings', 'Docs Generated', 'Duplicates', 'Decision', ''].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '12px 16px', fontWeight: 500 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr
                  key={r.pr_id}
                  onClick={() => navigate(`/status/${encodeURIComponent(r.pr_id)}`)}
                  style={{ cursor: 'pointer', borderTop: '1px solid var(--border)', transition: 'background 0.1s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={{ padding: '12px 16px', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}>{r.pr_id}</td>
                  <td style={{ padding: '12px 16px', fontSize: 13 }}>{r.repo_name}</td>
                  <td style={{ padding: '12px 16px', fontSize: 13 }}>{r.author}</td>
                  <td style={{ padding: '12px 16px', fontSize: 12, color: 'var(--text-muted)', maxWidth: 200 }}>
                    <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.summary}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: 13, color: (r.test_metrics?.coverage_pct ?? 0) >= 80 ? 'var(--pass)' : 'var(--fail)' }}>
                    {r.test_metrics?.coverage_pct ?? '—'}%
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: 13, color: r.findings?.length > 0 ? 'var(--review)' : 'var(--pass)' }}>
                    {r.findings?.length ?? 0}
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: 13, color: 'var(--info)' }}>
                    {r.doc_metrics?.generated_drafts_count ?? 0}
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: 13, color: (r.duplicate_metrics?.duplicate_count ?? 0) > 0 ? 'var(--fail)' : 'var(--pass)' }}>
                    {r.duplicate_metrics?.duplicate_count ?? 0}
                  </td>
                  <td style={{ padding: '12px 16px' }}><Badge decision={r.decision} /></td>
                  <td style={{ padding: '12px 16px', fontSize: 12, color: 'var(--accent)' }}>View →</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}
