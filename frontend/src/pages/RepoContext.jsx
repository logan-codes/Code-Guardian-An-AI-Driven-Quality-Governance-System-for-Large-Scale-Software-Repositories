import { useEffect, useState } from 'react'
import { getContext, getRepoCommits, resetRepo } from '../api'
import { Card, PageTitle, Empty, Tag, Btn, ErrorState, StatCard, Alert, PageSkeleton, clickable } from '../components/ui'
import { useToast } from '../components/Toast'
import Icon from '../components/icons'

export default function RepoContext() {
  const [ctx, setCtx] = useState(null)
  const [commits, setCommits] = useState([])
  const [activeTab, setActiveTab] = useState('functions')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState({})
  const [error, setError] = useState(null)
  const [resetting, setResetting] = useState(false)
  const toast = useToast()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setError(null)
    try {
      const [cRes, mRes] = await Promise.all([getContext(), getRepoCommits()])
      setCtx(cRes)
      setCommits(mRes.commits || [])
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleResetRepo() {
    if (!confirm('Reset dummy repository and externalized memory back to initial state?')) return
    setResetting(true)
    try {
      await resetRepo()
      await loadData()
      setExpanded({})
      toast.success('Repository and memory reset to the initial seed state.')
    } catch (e) {
      toast.error(e.message, { title: 'Reset failed' })
    } finally {
      setResetting(false)
    }
  }

  if (error && !ctx) return <ErrorState message={error} onRetry={loadData} />
  if (!ctx) return <PageSkeleton stats={3} rows={6} />

  const q = search.toLowerCase()
  const filtered = ctx.functions.filter(f =>
    !q ||
    f.name.toLowerCase().includes(q) ||
    f.file.toLowerCase().includes(q) ||
    (f.docstring || '').toLowerCase().includes(q)
  )

  function toggle(i) {
    setExpanded(e => ({ ...e, [i]: !e[i] }))
  }

  return (
    <div>
      <PageTitle
        sub="Externalized project context store & persistent repository memory (Paper Section IV-A & IV-B)."
        actions={
          <Btn variant="ghost" icon="refresh" onClick={handleResetRepo} loading={resetting}>
            {resetting ? 'Resetting…' : 'Reset dummy repo'}
          </Btn>
        }
      >
        Repository Context & Memory
      </PageTitle>

      <div className="stat-grid">
        <StatCard label="Indexed functions" value={ctx.total_indexed_functions} icon="code" color="var(--accent)" />
        <StatCard label="Documented functions" value={ctx.functions.filter(f => f.docstring).length} icon="fileText" color="var(--pass)" />
        <StatCard label="Commits logged" value={commits.length} icon="commit" color="var(--review)" />
      </div>

      <Alert tone="info" style={{ marginBottom: 20 }}>
        <strong style={{ color: 'var(--accent-text)' }}>Externalized memory core.</strong>{' '}
        This store persists every repository function, module and merge. Incoming PRs are compared against it to detect
        duplicate functionality and verify quality thresholds. Merged PRs are committed to <code>dummy_repo/</code> and re-indexed here.
      </Alert>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={activeTab === 'functions'}
          className={`tab${activeTab === 'functions' ? ' active' : ''}`} onClick={() => setActiveTab('functions')}>
          <Icon name="code" size={15} />Indexed functions<span className="tab-count">{ctx.total_indexed_functions}</span>
        </button>
        <button role="tab" aria-selected={activeTab === 'commits'}
          className={`tab${activeTab === 'commits' ? ' active' : ''}`} onClick={() => setActiveTab('commits')}>
          <Icon name="gitMerge" size={15} />Commit & merge log<span className="tab-count">{commits.length}</span>
        </button>
      </div>

      {activeTab === 'functions' ? (
        <>
          <div className="input-icon" style={{ marginBottom: 16 }}>
            <Icon name="search" size={16} />
            <input
              placeholder="Search indexed functions by name, file, or docstring…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Search indexed functions"
            />
          </div>

          {filtered.length === 0 ? (
            <Card><Empty icon="search" message="No functions match your search." /></Card>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {filtered.map(f => {
                const i = `${f.file}:${f.line}:${f.name}`
                const open = Boolean(expanded[i])
                return (
                  <Card key={i} style={{ padding: 0, overflow: 'hidden' }} className={open ? '' : 'card-hover'}>
                    <div
                      {...clickable(() => toggle(i))}
                      aria-expanded={open}
                      className="row"
                      style={{ gap: 12, padding: '14px 16px', background: open ? 'var(--surface-2)' : 'transparent' }}
                    >
                      <Icon name="chevronRight" size={16}
                        style={{ color: 'var(--text-dim)', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s', flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row wrap" style={{ gap: 10 }}>
                          <span className="mono" style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--accent-text)' }}>{f.name}</span>
                          <span className="mono muted" style={{ fontSize: 12 }}>({f.args?.join(', ')})</span>
                          {f.docstring && <span className="chip chip-on" style={{ fontSize: 10.5 }}>Documented</span>}
                        </div>
                        <div className="mono dim" style={{ fontSize: 11.5, marginTop: 3 }}>{f.file}:{f.line}</div>
                      </div>
                      <div className="row wrap hide-sm" style={{ gap: 6 }}>
                        {f.args?.slice(0, 4).map(a => <Tag key={a}>{a}</Tag>)}
                      </div>
                    </div>

                    {open && (
                      <div className="stack fade-in" style={{ borderTop: '1px solid var(--border)', padding: '14px 16px', gap: 14 }}>
                        {f.docstring && (
                          <div>
                            <div className="field-label" style={{ marginBottom: 6 }}>Docstring</div>
                            <div className="muted" style={{ fontSize: 13, fontStyle: 'italic', background: 'var(--surface-2)', padding: '8px 12px', borderRadius: 8 }}>
                              {f.docstring}
                            </div>
                          </div>
                        )}

                        {f.raw_code && (
                          <div>
                            <div className="field-label" style={{ marginBottom: 6 }}>Source code</div>
                            <pre className="code-block">{f.raw_code}</pre>
                          </div>
                        )}

                        <div>
                          <div className="field-label" style={{ marginBottom: 6 }}>AST tokens ({f.ast_tokens?.length})</div>
                          <div className="row wrap" style={{ gap: 4 }}>
                            {f.ast_tokens?.slice(0, 20).map((t, ti) => <Tag key={ti}>{t}</Tag>)}
                            {(f.ast_tokens?.length ?? 0) > 20 && <Tag>+{f.ast_tokens.length - 20} more</Tag>}
                          </div>
                        </div>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <div>
          {commits.length === 0 ? (
            <Card><Empty icon="commit" message="No commits logged yet." /></Card>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {commits.map(c => (
                <Card key={c.commit_hash} hover style={{ padding: '14px 16px' }}>
                  <div className="row wrap" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <div className="row wrap" style={{ gap: 10 }}>
                      <span className="chip chip-accent mono"><Icon name="commit" size={13} />{c.commit_hash}</span>
                      {c.pr_id && <Tag color="var(--pass)">{c.pr_id}</Tag>}
                      <span className="muted" style={{ fontSize: 12 }}>on <code>{c.branch}</code></span>
                    </div>
                    <span className="dim" style={{ fontSize: 11.5 }}>{new Date(c.timestamp).toLocaleString()}</span>
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 500, marginBottom: 8 }}>{c.message}</div>
                  <div className="muted" style={{ fontSize: 11.5 }}>
                    Author <strong>{c.author}</strong> · {c.files_changed?.length || 0} file(s) changed
                  </div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                    {c.files_changed?.map(f => <Tag key={f} color="var(--text)">{f}</Tag>)}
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
