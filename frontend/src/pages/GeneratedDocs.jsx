import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getReports } from '../api'
import { Card, PageTitle, Empty, ErrorState, StatCard, Btn, PageSkeleton } from '../components/ui'
import { useToast } from '../components/Toast'
import Icon from '../components/icons'

export default function GeneratedDocs() {
  const [reports, setReports] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(null)
  const toast = useToast()
  const navigate = useNavigate()

  function load() {
    setError(null)
    getReports().then(setReports).catch(e => setError(e.message))
  }

  useEffect(load, [])

  async function copy(text, i) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(i)
      toast.success('Docstring copied to clipboard.')
      setTimeout(() => setCopied(c => (c === i ? null : c)), 1500)
    } catch {
      toast.error('Clipboard access was denied by the browser.')
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!reports) return <PageSkeleton stats={3} rows={4} />

  // Collect all generated docs across all reports
  const allDocs = reports.flatMap(r =>
    (r.generated_docs || []).map(d => ({ ...d, pr_id: r.pr_id, decision: r.decision }))
  )

  const q = search.toLowerCase()
  const filtered = allDocs.filter(d =>
    !q ||
    d.function.toLowerCase().includes(q) ||
    d.file.toLowerCase().includes(q) ||
    d.pr_id.toLowerCase().includes(q)
  )

  return (
    <div>
      <PageTitle sub="Auto-generated documentation drafted by the CodeGuardian Documentation Engine for functions missing docstrings.">
        Generated Documentation
      </PageTitle>

      <div className="stat-grid">
        <StatCard label="Total docs generated" value={allDocs.length} icon="fileText" color="var(--accent)" />
        <StatCard label="Unique functions" value={new Set(allDocs.map(d => d.function)).size} icon="code" color="var(--pass)" />
        <StatCard label="Across PRs" value={reports.filter(r => (r.generated_docs?.length ?? 0) > 0).length} icon="pullRequest" color="var(--review)" />
      </div>

      <div className="input-icon" style={{ marginBottom: 16 }}>
        <Icon name="search" size={16} />
        <input
          placeholder="Search by function name, file, or PR ID…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          aria-label="Search generated docs"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <Empty
            icon="fileText"
            message={allDocs.length === 0
              ? 'No documentation has been generated yet. Submit a PR with functions missing docstrings.'
              : 'No results match your search.'}
            action={allDocs.length === 0 && <Btn icon="plus" onClick={() => navigate('/submit')}>Submit a PR</Btn>}
          />
        </Card>
      ) : (
        <div className="stack">
          {filtered.map((d, i) => (
            <Card key={i} hover>
              <div className="row wrap" style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 10, marginBottom: 4 }}>
                    <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-text)' }}>{d.function}()</span>
                    <span className="chip chip-accent"><Icon name="sparkles" size={12} />Auto-generated</span>
                  </div>
                  <div className="row mono dim" style={{ fontSize: 11.5, gap: 6 }}>
                    <span>{d.file}:{d.line}</span>
                    <span>·</span>
                    <span>from {d.pr_id}</span>
                  </div>
                </div>
                <div className="row">
                  <span className="chip chip-on"><Icon name="check" size={12} />PEP-257</span>
                  <Btn
                    variant={copied === i ? 'success' : 'ghost'}
                    size="sm"
                    icon={copied === i ? 'check' : 'copy'}
                    onClick={() => copy(d.drafted_docstring, i)}
                  >
                    {copied === i ? 'Copied' : 'Copy'}
                  </Btn>
                </div>
              </div>
              <pre className="code-block doc">{d.drafted_docstring}</pre>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
