import { useEffect, useState } from 'react'
import { getContext, getRepoCommits, resetRepo } from '../api'
import { Card, PageTitle, Spinner, Empty, Tag, Btn } from '../components/ui'

export default function RepoContext() {
  const [ctx, setCtx] = useState(null)
  const [commits, setCommits] = useState([])
  const [activeTab, setActiveTab] = useState('functions')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState({})

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const [cRes, mRes] = await Promise.all([getContext(), getRepoCommits()])
      setCtx(cRes)
      setCommits(mRes.commits || [])
    } catch (e) {
      console.error(e)
    }
  }

  async function handleResetRepo() {
    if (!confirm('Reset dummy repository and externalized memory back to initial state?')) return
    await resetRepo()
    await loadData()
    alert('Repository and memory reset successfully.')
  }

  if (!ctx) return <Spinner />

  const filtered = ctx.functions.filter(f =>
    !search ||
    f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.file.toLowerCase().includes(search.toLowerCase()) ||
    (f.docstring || '').toLowerCase().includes(search.toLowerCase())
  )

  function toggle(i) {
    setExpanded(e => ({ ...e, [i]: !e[i] }))
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <PageTitle sub="Externalized project context store & persistent repository memory (Paper Section IV-A & IV-B).">
            Repository Context & Memory
          </PageTitle>
        </div>
        <Btn variant="ghost" onClick={handleResetRepo} style={{ fontSize: 12 }}>
          🔄 Reset Dummy Repo
        </Btn>
      </div>

      {/* Metrics Row */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        <Card style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--info)' }}>{ctx.total_indexed_functions}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Indexed Functions in Memory</div>
        </Card>
        <Card style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--pass)' }}>
            {ctx.functions.filter(f => f.docstring).length}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Documented Functions</div>
        </Card>
        <Card style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--review)' }}>
            {commits.length}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Persistent Commits Logged</div>
        </Card>
      </div>

      <div style={{ background: 'var(--accent-bg)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 20, fontSize: 13 }}>
        <strong style={{ color: 'var(--accent)' }}>Externalized Memory Core:</strong>{' '}
        This data store persists all existing repository functions, modules, and merge history.
        When PRs are submitted in the IDE, CodeGuardian compares incoming code against this memory to detect duplicate functionality and verify quality thresholds.
        When a PR is merged, its code is committed directly to <code>dummy_repo/</code> on disk and dynamically re-indexed here.
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setActiveTab('functions')}
          style={{
            padding: '8px 16px',
            fontSize: 13,
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'functions' ? '2px solid var(--accent)' : '2px solid transparent',
            color: activeTab === 'functions' ? 'var(--text)' : 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          Indexed Functions ({ctx.total_indexed_functions})
        </button>
        <button
          onClick={() => setActiveTab('commits')}
          style={{
            padding: '8px 16px',
            fontSize: 13,
            fontWeight: 600,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'commits' ? '2px solid var(--accent)' : '2px solid transparent',
            color: activeTab === 'commits' ? 'var(--text)' : 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          Repository Commit & Merge Log ({commits.length})
        </button>
      </div>

      {activeTab === 'functions' ? (
        <>
          <div style={{ marginBottom: 16 }}>
            <input
              placeholder="Search indexed functions by name, file, or docstring..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {filtered.length === 0 ? (
            <Empty message="No functions match your search." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filtered.map((f, i) => (
                <Card key={i} style={{ padding: 0, overflow: 'hidden' }}>
                  <div
                    onClick={() => toggle(i)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '14px 16px', cursor: 'pointer',
                      transition: 'background 0.1s',
                      background: expanded[i] ? 'var(--surface-2)' : 'transparent'
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)', fontSize: 12, transform: expanded[i] ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s', display: 'inline-block' }}>▶</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 600, fontSize: 14, color: 'var(--info)' }}>
                          {f.name}
                        </span>
                        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: 'var(--text-muted)' }}>
                          ({f.args?.join(', ')})
                        </span>
                        {f.docstring && <span style={{ fontSize: 10, color: 'var(--pass)', background: 'var(--pass-bg)', padding: '1px 6px', borderRadius: 3 }}>Documented</span>}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3, fontFamily: 'JetBrains Mono, monospace' }}>
                        {f.file}:{f.line}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {f.args?.slice(0, 4).map(a => <Tag key={a}>{a}</Tag>)}
                    </div>
                  </div>

                  {expanded[i] && (
                    <div style={{ borderTop: '1px solid var(--border)', padding: '14px 16px' }}>
                      {f.docstring && (
                        <div style={{ marginBottom: 12 }}>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Docstring</div>
                          <div style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic', background: 'var(--surface-2)', padding: '8px 12px', borderRadius: 4 }}>
                            {f.docstring}
                          </div>
                        </div>
                      )}

                      {f.raw_code && (
                        <div style={{ marginBottom: 12 }}>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Source Code</div>
                          <pre style={{
                            background: '#0b1120', borderRadius: 6, padding: '12px 14px',
                            fontFamily: 'JetBrains Mono, monospace', fontSize: 12,
                            color: '#e2e8f0', border: '1px solid var(--border)',
                            overflowX: 'auto', whiteSpace: 'pre-wrap', margin: 0
                          }}>
                            {f.raw_code}
                          </pre>
                        </div>
                      )}

                      <div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>AST Tokens ({f.ast_tokens?.length})</div>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {f.ast_tokens?.slice(0, 20).map((t, ti) => <Tag key={ti}>{t}</Tag>)}
                          {(f.ast_tokens?.length ?? 0) > 20 && <Tag>+{f.ast_tokens.length - 20} more</Tag>}
                        </div>
                      </div>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Commits & Merge Log */
        <div>
          {commits.length === 0 ? (
            <Empty message="No commits logged yet." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {commits.map(c => (
                <Card key={c.commit_hash} style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{
                        fontFamily: 'JetBrains Mono, monospace',
                        fontWeight: 700,
                        fontSize: 13,
                        color: 'var(--info)',
                        background: 'var(--surface-2)',
                        padding: '2px 8px',
                        borderRadius: 4
                      }}>
                        {c.commit_hash}
                      </span>
                      {c.pr_id && <Tag color="var(--pass)">{c.pr_id}</Tag>}
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>on branch <code>{c.branch}</code></span>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                      {new Date(c.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>{c.message}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Author: <strong>{c.author}</strong> · Affected Files ({c.files_changed?.length || 0}):
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {c.files_changed?.map(f => (
                      <span key={f} style={{
                        fontSize: 10.5,
                        fontFamily: 'JetBrains Mono, monospace',
                        background: 'var(--surface-2)',
                        padding: '2px 6px',
                        borderRadius: 3,
                        color: 'var(--text)'
                      }}>
                        {f}
                      </span>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
