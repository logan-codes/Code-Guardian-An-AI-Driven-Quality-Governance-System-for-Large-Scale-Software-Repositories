import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getReports } from '../api'
import { Badge, Card, Empty, Btn, Tag, ErrorState, Meter, PageSkeleton, toneColor } from '../components/ui'
import Icon from '../components/icons'

function MetricRow({ label, value, color }) {
  return (
    <div className="kv-row">
      <span>{label}</span>
      <span style={{ color: color || 'var(--text)' }}>{value}</span>
    </div>
  )
}

const HERO = {
  PASS: { icon: 'checkCircle', title: 'Merge allowed', tone: 'pass' },
  REVIEW: { icon: 'eye', title: 'Manual review required', tone: 'review' },
  FAIL: { icon: 'xCircle', title: 'Merge blocked', tone: 'fail' },
}

export default function PRDetail() {
  const { prId } = useParams()
  const navigate = useNavigate()
  // undefined = loading, null = not found
  const [report, setReport] = useState(undefined)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('overview')

  function load() {
    setError(null)
    setReport(undefined)
    getReports()
      .then(all => setReport(all.find(r => r.pr_id === prId) || null))
      .catch(e => setError(e.message))
  }

  useEffect(load, [prId])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (report === undefined) return <PageSkeleton stats={3} rows={4} />
  if (report === null) {
    return (
      <Card style={{ maxWidth: 520, margin: '48px auto', textAlign: 'center' }}>
        <div className="empty-icon"><Icon name="search" size={22} /></div>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>Report not found</div>
        <div className="muted" style={{ fontSize: 13, marginBottom: 18 }}>
          No evaluation exists for <code>{prId}</code>. Reports are kept in memory, so they are cleared when the backend restarts.
        </div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Btn variant="ghost" icon="arrowLeft" onClick={() => navigate('/status')}>Merge Status</Btn>
          <Btn icon="plus" onClick={() => navigate('/submit')}>Submit a PR</Btn>
        </div>
      </Card>
    )
  }

  const tm = report.test_metrics
  const dm = report.doc_metrics
  const dup = report.duplicate_metrics
  const minCoverage = tm.min_required_coverage ?? 80
  const hero = HERO[report.decision] || HERO.REVIEW

  const order = { ERROR: 0, WARNING: 1, INFO: 2 }
  const findings = [...report.findings].sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3))

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'dashboard' },
    { id: 'findings', label: 'Findings', icon: 'alert', count: report.findings.length },
    { id: 'docs', label: 'Docs', icon: 'fileText', count: report.generated_docs?.length ?? 0 },
    { id: 'remediation', label: 'Remediation', icon: 'bulb', count: report.remediation_steps?.length ?? 0 },
  ]

  return (
    <div>
      <Btn variant="link" size="sm" icon="arrowLeft" onClick={() => navigate('/status')} style={{ marginBottom: 10, marginLeft: -6 }}>
        Merge Status
      </Btn>

      <div className="page-title">
        <div>
          <div className="row" style={{ gap: 12 }}>
            <h1 className="mono" style={{ fontSize: 22 }}>{report.pr_id}</h1>
            <Badge decision={report.decision} size="lg" />
          </div>
          <p className="row" style={{ gap: 6 }}>
            <Icon name="pullRequest" size={14} /> {report.author} · {report.repo_name}
          </p>
        </div>
        <div className="page-actions">
          <Btn onClick={() => navigate('/submit')} variant="ghost" icon="plus">Submit new PR</Btn>
        </div>
      </div>

      <div className="decision-hero" style={{
        '--hero-color': `var(--${hero.tone})`, '--hero-bg': `var(--${hero.tone}-bg)`, '--hero-border': `var(--${hero.tone}-border)`,
      }}>
        <div className="decision-hero-icon"><Icon name={hero.icon} size={24} /></div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 16, color: `var(--${hero.tone})` }}>{hero.title}</div>
          <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{report.summary}</div>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {tabs.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={15} />
            {t.label}
            {t.count != null && <span className="tab-count">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid-3 fade-in">
          <Card title="Test & coverage" icon="testTube">
            <div style={{ marginBottom: 12 }}>
              <Meter value={tm.coverage_pct} color={(tm.coverage_pct ?? 0) >= minCoverage ? 'var(--pass)' : 'var(--fail)'} />
            </div>
            <MetricRow label="Min required" value={`${tm.min_required_coverage}%`} />
            <MetricRow label="TDD compliant" value={tm.tdd_compliant ? 'Yes' : 'No'} color={tm.tdd_compliant ? 'var(--pass)' : 'var(--fail)'} />
            <MetricRow label="Test files" value={tm.accompanying_test_files} />
            <MetricRow label="Changed functions" value={tm.total_changed_functions} />
            {tm.untested_functions?.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div className="field-label" style={{ marginBottom: 6 }}>Untested functions</div>
                <div className="row wrap" style={{ gap: 4 }}>
                  {tm.untested_functions.map(f => <Tag key={f} color="var(--fail)">{f}</Tag>)}
                </div>
              </div>
            )}
          </Card>

          <Card title="Documentation" icon="fileText">
            <div style={{ marginBottom: 12 }}>
              <Meter value={dm.doc_coverage_pct} color={(dm.doc_coverage_pct ?? 0) >= 80 ? 'var(--pass)' : 'var(--review)'} />
            </div>
            <MetricRow label="Total functions" value={dm.total_functions} />
            <MetricRow label="Missing docstrings" value={dm.missing_docstrings} color={dm.missing_docstrings > 0 ? 'var(--review)' : 'var(--pass)'} />
            <MetricRow label="Auto-generated docs" value={dm.generated_drafts_count} color="var(--accent-text)" />
          </Card>

          <Card title="Duplicate & reuse" icon="layers">
            <MetricRow label="Duplicates found" value={dup.duplicate_count} color={dup.duplicate_count > 0 ? 'var(--fail)' : 'var(--pass)'} />
            <MetricRow label="Similarity threshold" value={`${Math.round(dup.threshold_configured * 100)}%`} />
            {dup.duplicates?.length > 0 && (
              <div className="stack" style={{ gap: 8, marginTop: 12 }}>
                {dup.duplicates.map((d, i) => (
                  <div key={i} style={{ fontSize: 12, background: 'var(--surface-2)', border: '1px solid var(--border)', padding: '8px 10px', borderRadius: 8 }}>
                    <div className="mono" style={{ color: 'var(--fail)', marginBottom: 2 }}>{d.new_function}</div>
                    <div className="muted">↳ similar to <span className="mono">{d.existing_function}</span></div>
                    <div style={{ marginTop: 6 }}>
                      <Meter value={Math.round(d.similarity_score * 100)} color="var(--review)" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'findings' && (
        <div className="fade-in">
          {findings.length === 0 ? (
            <Card><Empty icon="checkCircle" message="No findings. Code passed all checks cleanly." /></Card>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {findings.map((f, i) => (
                <div key={i} className="card finding" style={{ '--sev': toneColor(f.severity) }}>
                  <div className="row wrap" style={{ marginBottom: 8 }}>
                    <Badge decision={f.severity} />
                    <Tag>{f.module}</Tag>
                    <span className="mono dim" style={{ fontSize: 11.5 }}>{f.file}{f.line ? `:${f.line}` : ''}</span>
                  </div>
                  <div style={{ fontSize: 13.5 }}>{f.message}</div>
                  {f.suggestion && (
                    <div className="suggestion"><Icon name="bulb" size={15} />{f.suggestion}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'docs' && (
        <div className="fade-in">
          {!report.generated_docs?.length ? (
            <Card><Empty icon="fileText" message="No documentation was auto-generated for this PR. All functions had existing docstrings." /></Card>
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              {report.generated_docs.map((d, i) => (
                <Card key={i}>
                  <div className="row wrap" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                    <div className="row">
                      <span className="mono" style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--accent-text)' }}>{d.function}()</span>
                      <span className="mono dim" style={{ fontSize: 11.5 }}>{d.file}:{d.line}</span>
                    </div>
                    <span className="chip chip-accent"><Icon name="sparkles" size={12} />Auto-generated</span>
                  </div>
                  <pre className="code-block doc">{d.drafted_docstring}</pre>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'remediation' && (
        <Card title="Actionable remediation steps" icon="bulb" className="fade-in">
          {!report.remediation_steps?.length ? (
            <Empty icon="checkCircle" message="No remediations required." />
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {report.remediation_steps.map((step, i) => (
                <div key={i} className="step">
                  <div className="step-num">{i + 1}</div>
                  <div>{step}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
