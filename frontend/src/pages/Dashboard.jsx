import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getReports, getPolicy } from '../api'
import {
  Badge, Card, PageTitle, Empty, ErrorState, StatCard, Meter, Btn, Skeleton, PageSkeleton, clickable,
} from '../components/ui'
import { DonutChart, LineChart, BarChart } from '../components/charts'
import Icon from '../components/icons'

const TREND_WINDOW = 12

function shortLabel(prId) {
  return prId.length > 9 ? `${prId.slice(0, 8)}…` : prId
}

export default function Dashboard() {
  const [reports, setReports] = useState(null)
  const [policy, setPolicy] = useState(null)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  function load() {
    setError(null)
    getReports().then(setReports).catch(e => setError(e.message))
    getPolicy().then(setPolicy).catch(() => setPolicy(false))
  }

  useEffect(load, [])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!reports) return <PageSkeleton stats={4} rows={6} />

  const minCoverage = policy?.min_coverage_pct ?? 80
  const aiEngine = policy?.groq_api_key ? 'Groq LPU' : policy?.gemini_api_key ? 'Google Gemini' : 'Heuristic Mode'

  const pass = reports.filter(r => r.decision === 'PASS').length
  const review = reports.filter(r => r.decision === 'REVIEW').length
  const fail = reports.filter(r => r.decision === 'FAIL').length
  const passRate = reports.length ? Math.round((pass / reports.length) * 100) : 0
  const recent = reports.slice(0, 6)

  // Reports arrive newest-first; charts read left-to-right chronologically.
  const trend = [...reports].reverse().slice(-TREND_WINDOW)
  const coveragePoints = trend
    .filter(r => r.test_metrics?.coverage_pct != null)
    .map(r => ({ label: shortLabel(r.pr_id), value: r.test_metrics.coverage_pct }))
  const findingPoints = trend.map(r => ({
    label: shortLabel(r.pr_id),
    value: r.findings?.length ?? 0,
    color: r.decision === 'FAIL' ? 'var(--fail)' : r.decision === 'REVIEW' ? 'var(--review)' : 'var(--pass)',
  }))

  const segments = [
    { label: 'Passed', value: pass, color: 'var(--pass)' },
    { label: 'Needs review', value: review, color: 'var(--review)' },
    { label: 'Blocked', value: fail, color: 'var(--fail)' },
  ]

  return (
    <div>
      <PageTitle
        sub="Real-time overview of your repository's quality governance posture."
        actions={<Btn icon="plus" onClick={() => navigate('/submit')}>Submit PR</Btn>}
      >
        Dashboard
      </PageTitle>

      <div className="stat-grid">
        <StatCard label="Total Evaluations" value={reports.length} icon="activity" color="var(--accent)"
          sub={<><Icon name="trendUp" size={13} /> {passRate}% pass rate</>} />
        <StatCard label="Passed" value={pass} icon="checkCircle" color="var(--pass)" sub="Merge allowed" />
        <StatCard label="Needs Review" value={review} icon="eye" color="var(--review)" sub="Advisory warnings" />
        <StatCard label="Blocked" value={fail} icon="xCircle" color="var(--fail)" sub="Policy violations" />
      </div>

      {/* Charts */}
      <div className="grid-main" style={{ marginBottom: 20, alignItems: 'stretch' }}>
        <Card title="Coverage trend" icon="trendUp" sub={`Last ${coveragePoints.length} evaluations vs. policy minimum`}>
          {coveragePoints.length === 0 ? (
            <Empty icon="testTube" message="Coverage data will appear after your first evaluation." />
          ) : (
            <LineChart points={coveragePoints} threshold={minCoverage} unit="%" color="var(--accent)" />
          )}
        </Card>

        <Card title="Gate decisions" icon="shield" sub="All-time distribution">
          <div className="row" style={{ gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
            <DonutChart segments={segments} centerValue={`${passRate}%`} centerLabel="pass rate" size={150} />
            <div className="chart-legend" style={{ flex: 1, minWidth: 130 }}>
              {segments.map(s => (
                <div key={s.label} className="legend-item">
                  <span className="legend-swatch" style={{ background: s.color }} />
                  <span className="muted">{s.label}</span>
                  <span className="legend-value">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid-main">
        <div className="stack" style={{ gap: 20 }}>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <div className="card-head" style={{ padding: '18px 20px 0' }}>
              <div className="card-title"><Icon name="pullRequest" size={16} />Recent evaluations</div>
              <Btn variant="link" size="sm" onClick={() => navigate('/status')}>
                View all <Icon name="arrowRight" size={14} />
              </Btn>
            </div>

            {recent.length === 0 ? (
              <Empty icon="pullRequest" message="No evaluations yet. Submit a PR to get started."
                action={<Btn icon="plus" onClick={() => navigate('/submit')}>Submit your first PR</Btn>} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>PR</th><th>Author</th><th>Repo</th><th>Coverage</th><th>Findings</th><th>Gate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((r, i) => {
                      const cov = r.test_metrics?.coverage_pct
                      const ok = (cov ?? 0) >= (r.test_metrics?.min_required_coverage ?? minCoverage)
                      return (
                        <tr key={`${r.pr_id}-${i}`} {...clickable(() => navigate(`/status/${encodeURIComponent(r.pr_id)}`))}>
                          <td className="mono" style={{ fontWeight: 600 }}>{r.pr_id}</td>
                          <td>{r.author}</td>
                          <td className="muted">{r.repo_name}</td>
                          <td><Meter value={cov} color={ok ? 'var(--pass)' : 'var(--fail)'} /></td>
                          <td>
                            <span className={`chip ${r.findings?.length > 0 ? 'chip-warn' : 'chip-on'}`}>
                              {r.findings?.length ?? 0}
                            </span>
                          </td>
                          <td><Badge decision={r.decision} /></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {findingPoints.length > 0 && (
            <Card title="Findings per evaluation" icon="alert" sub="Bar colour shows the gate decision">
              <BarChart points={findingPoints} height={180} />
            </Card>
          )}
        </div>

        <div className="stack">
          <Card
            title="Active policy" icon="sliders"
            action={<Btn variant="link" size="sm" onClick={() => navigate('/policy')}>Configure</Btn>}
          >
            {policy ? (
              <div>
                <div className="kv-row">
                  <span>AI engine</span>
                  <span className={`chip ${aiEngine !== 'Heuristic Mode' ? 'chip-on' : 'chip-warn'}`}>{aiEngine}</span>
                </div>
                <div className="kv-row"><span>Min coverage</span><span>{policy.min_coverage_pct}%</span></div>
                {[
                  ['TDD enforcement', policy.enforce_tdd, 'chip-on'],
                  ['Require docstrings', policy.require_docstrings, 'chip-on'],
                  ['Block on security', policy.block_on_security_issues, 'chip-danger'],
                ].map(([label, on, cls]) => (
                  <div key={label} className="kv-row">
                    <span>{label}</span>
                    <span className={`chip ${on ? cls : ''}`}>{on ? 'Enabled' : 'Off'}</span>
                  </div>
                ))}
                <div className="kv-row">
                  <span>Duplicate threshold</span>
                  <span>{Math.round(policy.duplicate_similarity_threshold * 100)}%</span>
                </div>
              </div>
            ) : policy === false ? (
              <div className="muted" style={{ fontSize: 12.5 }}>Policy unavailable.</div>
            ) : (
              <div className="stack" style={{ gap: 12 }}>
                {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={14} />)}
              </div>
            )}
          </Card>

          <Card accent title="Quick actions" icon="zap">
            <div className="stack" style={{ gap: 8 }}>
              {[
                { label: 'Submit new PR', to: '/submit', icon: 'pullRequest' },
                { label: 'Browse generated docs', to: '/docs', icon: 'fileText' },
                { label: 'Explore repo context', to: '/context', icon: 'database' },
              ].map(a => (
                <Btn key={a.to} variant="ghost" icon={a.icon} onClick={() => navigate(a.to)}
                  style={{ justifyContent: 'flex-start' }}>
                  {a.label}
                  <Icon name="arrowRight" size={14} style={{ marginLeft: 'auto', opacity: 0.6 }} />
                </Btn>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
