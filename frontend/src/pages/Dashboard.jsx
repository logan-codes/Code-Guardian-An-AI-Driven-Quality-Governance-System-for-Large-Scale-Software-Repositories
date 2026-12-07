import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getReports, getPolicy } from '../api'
import { Badge, Card, PageTitle, Spinner, Empty } from '../components/ui'

function StatCard({ label, value, sub, color = 'var(--info)' }) {
  return (
    <Card style={{ flex: 1, minWidth: 140 }}>
      <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontWeight: 600, marginTop: 4 }}>{label}</div>
      {sub && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{sub}</div>}
    </Card>
  )
}

export default function Dashboard() {
  const [reports, setReports] = useState(null)
  const [policy, setPolicy] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    getReports().then(setReports)
    getPolicy().then(setPolicy)
  }, [])

  if (!reports) return <Spinner />

  const pass = reports.filter(r => r.decision === 'PASS').length
  const review = reports.filter(r => r.decision === 'REVIEW').length
  const fail = reports.filter(r => r.decision === 'FAIL').length
  const recent = reports.slice(0, 6)

  return (
    <div>
      <PageTitle sub="Real-time overview of your repository's quality governance posture.">
        Dashboard
      </PageTitle>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
        <StatCard label="Total Evaluations" value={reports.length} sub="All time" color="var(--info)" />
        <StatCard label="Passed" value={pass} sub="Merge allowed" color="var(--pass)" />
        <StatCard label="Needs Review" value={review} sub="Advisory warnings" color="var(--review)" />
        <StatCard label="Blocked" value={fail} sub="Policy violations" color="var(--fail)" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
        {/* Recent PRs */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ fontWeight: 600 }}>Recent Evaluations</div>
            <button
              onClick={() => navigate('/status')}
              style={{ fontSize: 12, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}
            >
              View All →
            </button>
          </div>

          {recent.length === 0 ? (
            <Empty message="No evaluations yet. Submit a PR to get started." />
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ color: 'var(--text-muted)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <th style={{ textAlign: 'left', padding: '0 0 10px 0', fontWeight: 500 }}>PR ID</th>
                  <th style={{ textAlign: 'left', padding: '0 0 10px 0', fontWeight: 500 }}>Author</th>
                  <th style={{ textAlign: 'left', padding: '0 0 10px 0', fontWeight: 500 }}>Repo</th>
                  <th style={{ textAlign: 'left', padding: '0 0 10px 0', fontWeight: 500 }}>Coverage</th>
                  <th style={{ textAlign: 'left', padding: '0 0 10px 0', fontWeight: 500 }}>Findings</th>
                  <th style={{ textAlign: 'left', padding: '0 0 10px 0', fontWeight: 500 }}>Gate</th>
                </tr>
              </thead>
              <tbody>
                {recent.map(r => (
                  <tr
                    key={r.pr_id}
                    onClick={() => navigate(`/status/${encodeURIComponent(r.pr_id)}`)}
                    style={{ cursor: 'pointer', borderTop: '1px solid var(--border)' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '10px 0', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}>{r.pr_id}</td>
                    <td style={{ padding: '10px 0', fontSize: 13 }}>{r.author}</td>
                    <td style={{ padding: '10px 0', fontSize: 13, color: 'var(--text-muted)' }}>{r.repo_name}</td>
                    <td style={{ padding: '10px 0', fontSize: 13 }}>
                      <span style={{ color: r.test_metrics?.coverage_pct >= (policy?.min_coverage_pct || 80) ? 'var(--pass)' : 'var(--fail)' }}>
                        {r.test_metrics?.coverage_pct ?? '—'}%
                      </span>
                    </td>
                    <td style={{ padding: '10px 0', fontSize: 13 }}>
                      <span style={{ color: r.findings?.length > 0 ? 'var(--review)' : 'var(--pass)' }}>
                        {r.findings?.length ?? 0}
                      </span>
                    </td>
                    <td style={{ padding: '10px 0' }}><Badge decision={r.decision} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        {/* Policy Snapshot */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <div style={{ fontWeight: 600, marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Policy & Settings</span>
              <button
                onClick={() => navigate('/policy')}
                style={{ fontSize: 11, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}
              >Configure →</button>
            </div>
            {policy ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  {
                    label: 'AI Engine',
                    value: policy.groq_api_key ? 'Groq LPU' : 'Heuristic Mode',
                    color: policy.groq_api_key ? 'var(--pass)' : 'var(--review)'
                  },
                  { label: 'Min Coverage', value: `${policy.min_coverage_pct}%` },
                  { label: 'TDD Enforcement', value: policy.enforce_tdd ? 'Enabled' : 'Disabled', color: policy.enforce_tdd ? 'var(--pass)' : 'var(--text-muted)' },
                  { label: 'Require Docstrings', value: policy.require_docstrings ? 'Enabled' : 'Disabled', color: policy.require_docstrings ? 'var(--pass)' : 'var(--text-muted)' },
                  { label: 'Block on Security', value: policy.block_on_security_issues ? 'Enabled' : 'Disabled', color: policy.block_on_security_issues ? 'var(--fail)' : 'var(--text-muted)' },
                  { label: 'Dup. Threshold', value: `${Math.round(policy.duplicate_similarity_threshold * 100)}%` },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ color: 'var(--text-muted)' }}>{item.label}</span>
                    <span style={{ fontWeight: 600, color: item.color || 'var(--info)' }}>{item.value}</span>
                  </div>
                ))}
              </div>
            ) : <Spinner />}
          </Card>

          <Card style={{ background: 'var(--accent-bg)', borderColor: 'rgba(59,130,246,0.3)' }}>
            <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 13 }}>Quick Actions</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { label: '→ Submit New PR', to: '/submit' },
                { label: '→ Browse Docs', to: '/docs' },
                { label: '→ Repo Context', to: '/context' },
              ].map(a => (
                <button
                  key={a.to}
                  onClick={() => navigate(a.to)}
                  style={{
                    textAlign: 'left', background: 'none', border: 'none',
                    color: 'var(--accent)', fontSize: 13, fontWeight: 500,
                    cursor: 'pointer', padding: 0
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
