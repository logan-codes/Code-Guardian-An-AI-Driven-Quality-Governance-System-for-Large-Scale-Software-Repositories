import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getReports } from '../api'
import { Badge, Card, PageTitle, Spinner, Empty, Btn, Tag } from '../components/ui'

function Section({ title, children }) {
  return (
    <Card style={{ marginBottom: 16 }}>
      <div style={{ fontWeight: 600, marginBottom: 14, fontSize: 14, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
        {title}
      </div>
      {children}
    </Card>
  )
}

function MetricRow({ label, value, color }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
      <span style={{ color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ fontWeight: 600, color: color || 'var(--info)' }}>{value}</span>
    </div>
  )
}

export default function PRDetail() {
  const { prId } = useParams()
  const navigate = useNavigate()
  const [report, setReport] = useState(null)
  const [tab, setTab] = useState('overview')

  useEffect(() => {
    getReports().then(all => {
      const found = all.find(r => r.pr_id === decodeURIComponent(prId))
      setReport(found || null)
    })
  }, [prId])

  if (!report) return <Spinner />

  const errorFindings = report.findings.filter(f => f.severity === 'ERROR')
  const warnFindings = report.findings.filter(f => f.severity === 'WARNING')
  const infoFindings = report.findings.filter(f => f.severity === 'INFO')

  const tabs = ['overview', 'findings', 'docs', 'remediation']

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <button onClick={() => navigate('/status')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13 }}>
              ← Merge Status
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h1 style={{ fontSize: 20, fontWeight: 700 }}>{report.pr_id}</h1>
            <Badge decision={report.decision} />
          </div>
          <div style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: 13 }}>
            {report.author} · {report.repo_name}
          </div>
        </div>
        <Btn onClick={() => navigate('/submit')} variant="ghost">Submit New PR</Btn>
      </div>

      {/* Gate Banner */}
      <div style={{
        padding: '14px 20px',
        borderRadius: 8,
        marginBottom: 20,
        display: 'flex', alignItems: 'center', gap: 14,
        background: report.decision === 'PASS' ? 'var(--pass-bg)' : report.decision === 'REVIEW' ? 'var(--review-bg)' : 'var(--fail-bg)',
        border: `1px solid ${report.decision === 'PASS' ? 'var(--pass)' : report.decision === 'REVIEW' ? 'var(--review)' : 'var(--fail)'}`
      }}>
        <span style={{ fontSize: 24 }}>{report.decision === 'PASS' ? '✅' : report.decision === 'REVIEW' ? '⚠️' : '🚫'}</span>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>
            {report.decision === 'PASS' ? 'Merge Allowed' : report.decision === 'REVIEW' ? 'Manual Review Required' : 'Merge Blocked'}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{report.summary}</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '8px 16px', fontSize: 13, fontWeight: 500,
            background: 'none', border: 'none',
            borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent',
            color: tab === t ? 'var(--text)' : 'var(--text-muted)',
            cursor: 'pointer', textTransform: 'capitalize', marginBottom: -1
          }}>{t}</button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
          <Section title="Test & Coverage">
            <MetricRow label="Coverage" value={`${report.test_metrics.coverage_pct ?? '—'}%`} color={(report.test_metrics.coverage_pct ?? 0) >= 80 ? 'var(--pass)' : 'var(--fail)'} />
            <MetricRow label="Min Required" value={`${report.test_metrics.min_required_coverage}%`} />
            <MetricRow label="TDD Compliant" value={report.test_metrics.tdd_compliant ? 'Yes' : 'No'} color={report.test_metrics.tdd_compliant ? 'var(--pass)' : 'var(--fail)'} />
            <MetricRow label="Test Files" value={report.test_metrics.accompanying_test_files} />
            <MetricRow label="Changed Functions" value={report.test_metrics.total_changed_functions} />
            {report.test_metrics.untested_functions?.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>Untested Functions:</div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {report.test_metrics.untested_functions.map(f => <Tag key={f} color="var(--fail)">{f}</Tag>)}
                </div>
              </div>
            )}
          </Section>

          <Section title="Documentation">
            <MetricRow label="Doc Coverage" value={`${report.doc_metrics.doc_coverage_pct}%`} color={(report.doc_metrics.doc_coverage_pct ?? 0) >= 80 ? 'var(--pass)' : 'var(--review)'} />
            <MetricRow label="Total Functions" value={report.doc_metrics.total_functions} />
            <MetricRow label="Missing Docstrings" value={report.doc_metrics.missing_docstrings} color={report.doc_metrics.missing_docstrings > 0 ? 'var(--review)' : 'var(--pass)'} />
            <MetricRow label="Auto-Generated Docs" value={report.doc_metrics.generated_drafts_count} color="var(--info)" />
          </Section>

          <Section title="Duplicate & Reuse">
            <MetricRow label="Duplicates Found" value={report.duplicate_metrics.duplicate_count} color={report.duplicate_metrics.duplicate_count > 0 ? 'var(--fail)' : 'var(--pass)'} />
            <MetricRow label="Sim. Threshold" value={`${Math.round(report.duplicate_metrics.threshold_configured * 100)}%`} />
            {report.duplicate_metrics.duplicates?.length > 0 && (
              <div style={{ marginTop: 10 }}>
                {report.duplicate_metrics.duplicates.map((d, i) => (
                  <div key={i} style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, background: 'var(--surface-2)', padding: '6px 8px', borderRadius: 4 }}>
                    <div style={{ color: 'var(--fail)', fontFamily: 'JetBrains Mono, monospace', marginBottom: 2 }}>{d.new_function}</div>
                    <div>↳ similar to: <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{d.existing_function}</span></div>
                    <div style={{ color: 'var(--review)' }}>Similarity: {Math.round(d.similarity_score * 100)}%</div>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      )}

      {/* Findings Tab */}
      {tab === 'findings' && (
        <div>
          {report.findings.length === 0 ? (
            <Empty message="No findings. Code passed all checks cleanly." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...errorFindings, ...warnFindings, ...infoFindings].map((f, i) => (
                <div key={i} style={{
                  borderLeft: `4px solid ${f.severity === 'ERROR' ? 'var(--fail)' : f.severity === 'WARNING' ? 'var(--review)' : 'var(--accent)'}`,
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderLeftWidth: 4,
                  borderLeftColor: f.severity === 'ERROR' ? 'var(--fail)' : f.severity === 'WARNING' ? 'var(--review)' : 'var(--accent)',
                  borderRadius: '0 6px 6px 0',
                  padding: '12px 16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <Badge decision={f.severity} />
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', background: 'var(--surface-2)', padding: '1px 6px', borderRadius: 3, fontFamily: 'JetBrains Mono, monospace' }}>
                      {f.module}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-dim)', fontFamily: 'JetBrains Mono, monospace' }}>
                      {f.file}{f.line ? `:${f.line}` : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, marginBottom: f.suggestion ? 6 : 0 }}>{f.message}</div>
                  {f.suggestion && (
                    <div style={{ fontSize: 12, color: 'var(--accent)', padding: '6px 10px', background: 'var(--accent-bg)', borderRadius: 4 }}>
                      💡 {f.suggestion}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Docs Tab */}
      {tab === 'docs' && (
        <div>
          {report.generated_docs?.length === 0 ? (
            <Empty message="No documentation was auto-generated for this PR. All functions had existing docstrings." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {report.generated_docs?.map((d, i) => (
                <Card key={i}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 600, color: 'var(--info)' }}>{d.function}()</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>{d.file}:{d.line}</span>
                    </div>
                    <span style={{ fontSize: 11, background: 'var(--accent-bg)', color: 'var(--accent)', padding: '2px 8px', borderRadius: 3, border: '1px solid var(--accent)' }}>
                      Auto-Generated
                    </span>
                  </div>
                  <pre style={{
                    background: '#0b1120', borderRadius: 6, padding: 12,
                    fontFamily: 'JetBrains Mono, monospace', fontSize: 12,
                    color: '#7dd3fc', border: '1px solid var(--border)',
                    overflowX: 'auto', whiteSpace: 'pre-wrap', margin: 0
                  }}>
                    {d.drafted_docstring}
                  </pre>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Remediation Tab */}
      {tab === 'remediation' && (
        <Section title="Actionable Remediation Steps">
          {report.remediation_steps?.length === 0 ? (
            <Empty message="No remediations required." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {report.remediation_steps?.map((step, i) => (
                <div key={i} style={{
                  display: 'flex', gap: 12, padding: '12px 14px',
                  background: 'var(--surface-2)', borderRadius: 6, border: '1px solid var(--border)'
                }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: '50%',
                    background: 'var(--accent)', color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 11, fontWeight: 700, flexShrink: 0
                  }}>{i + 1}</div>
                  <div style={{ fontSize: 13 }}>{step}</div>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}
    </div>
  )
}
