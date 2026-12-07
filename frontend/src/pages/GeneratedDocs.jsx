import { useEffect, useState } from 'react'
import { getReports } from '../api'
import { Card, PageTitle, Spinner, Empty, Tag } from '../components/ui'

export default function GeneratedDocs() {
  const [reports, setReports] = useState(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    getReports().then(setReports)
  }, [])

  if (!reports) return <Spinner />

  // Collect all generated docs across all reports
  const allDocs = reports.flatMap(r =>
    (r.generated_docs || []).map(d => ({ ...d, pr_id: r.pr_id, decision: r.decision }))
  )

  // Also collect docstrings from functions that passed (had docstrings)
  const functionCatalog = reports.flatMap(r => {
    if (!r.test_metrics) return []
    return []
  })

  const filtered = allDocs.filter(d =>
    !search ||
    d.function.toLowerCase().includes(search.toLowerCase()) ||
    d.file.toLowerCase().includes(search.toLowerCase()) ||
    d.pr_id.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      <PageTitle sub="Auto-generated documentation drafted by the CodeGuardian Documentation Engine for functions missing docstrings.">
        Generated Documentation
      </PageTitle>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        {[
          { label: 'Total Docs Generated', value: allDocs.length, color: 'var(--info)' },
          { label: 'Unique Functions', value: new Set(allDocs.map(d => d.function)).size, color: 'var(--pass)' },
          { label: 'Across PRs', value: reports.filter(r => (r.generated_docs?.length ?? 0) > 0).length, color: 'var(--review)' },
        ].map(s => (
          <Card key={s.label} style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Search */}
      <div style={{ marginBottom: 16 }}>
        <input
          placeholder="Search by function name, file, or PR ID..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <Empty message={
          allDocs.length === 0
            ? "No documentation has been generated yet. Submit a PR with functions missing docstrings."
            : "No results match your search."
        } />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filtered.map((d, i) => (
            <Card key={i}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 15, fontWeight: 700, color: 'var(--info)' }}>
                      {d.function}()
                    </span>
                    <Tag>Auto-Generated</Tag>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-muted)' }}>
                      {d.file}:{d.line}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>·</span>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-muted)' }}>
                      from {d.pr_id}
                    </span>
                  </div>
                </div>
                <div style={{ fontSize: 11, background: 'var(--accent-bg)', color: 'var(--accent)', padding: '3px 10px', borderRadius: 20, border: '1px solid var(--accent)' }}>
                  PEP-257 Compliant
                </div>
              </div>

              {/* Docstring display */}
              <pre style={{
                background: '#0b1120',
                borderRadius: 6,
                padding: '14px 16px',
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 12.5,
                color: '#7dd3fc',
                border: '1px solid var(--border)',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                margin: 0,
                lineHeight: 1.6
              }}>
                {d.drafted_docstring}
              </pre>

              {/* Action: Copy */}
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => navigator.clipboard.writeText(d.drafted_docstring)}
                  style={{
                    fontSize: 11, fontWeight: 500,
                    background: 'var(--surface-2)', border: '1px solid var(--border)',
                    color: 'var(--text-muted)', padding: '4px 12px', borderRadius: 4, cursor: 'pointer'
                  }}
                >
                  Copy Docstring
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
