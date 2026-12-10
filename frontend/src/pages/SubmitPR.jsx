import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  evaluatePR,
  getRepoTree,
  getRepoFile,
  createRepoFolder,
  mergePR,
  resetRepo
} from '../api'
import { Btn, Badge, Spinner, Skeleton, Alert, Empty, clickable, toneColor } from '../components/ui'
import { useToast } from '../components/Toast'
import Icon from '../components/icons'

const PRESETS = {
  pass: {
    title: 'feat: add calculate order total with tests',
    branch: 'feat/order-pricing',
    files: [
      {
        path: 'src/core/orders.py',
        content: `"""
Order processing and total calculation.
"""

def calculate_order_total(subtotal: float, discount_rate: float, tax_rate: float = 0.05) -> float:
    """Calculates final order total applying discount then tax.
    
    :param subtotal: Base order amount before discounts
    :param discount_rate: Percentage discount to apply (0.0 to 1.0)
    :param tax_rate: Sales tax rate to apply after discount
    :return: Final calculated total amount
    """
    discounted = subtotal * (1.0 - discount_rate)
    return round(discounted * (1.0 + tax_rate), 2)
`
      },
      {
        path: 'tests/test_orders.py',
        content: `"""
Unit tests for order total calculations.
"""
from src.core.orders import calculate_order_total

def test_calculate_order_total():
    assert calculate_order_total(100.0, 0.1, 0.05) == 94.5
    assert calculate_order_total(50.0, 0.0, 0.0) == 50.0
`
      }
    ],
    coverage: 95,
    history: 'test: add test for order total, feat: implement calculate_order_total'
  },
  review: {
    title: 'feat: add customer tier status helper',
    branch: 'feat/customer-tier',
    files: [
      {
        path: 'src/utils/tier.py',
        content: `def get_customer_tier(spent_amount: float) -> str:
    if spent_amount >= 1000.0:
        return "PLATINUM"
    elif spent_amount >= 500.0:
        return "GOLD"
    return "STANDARD"
`
      },
      {
        path: 'tests/test_tier.py',
        content: `from src.utils.tier import get_customer_tier

def test_get_customer_tier():
    assert get_customer_tier(1200) == "PLATINUM"
    assert get_customer_tier(600) == "GOLD"
`
      }
    ],
    coverage: 85,
    history: 'test: add tier test, feat: implement get_customer_tier'
  },
  fail_security: {
    title: 'feat: add dynamic expression formula calculator',
    branch: 'feat/calc-eval',
    files: [
      {
        path: 'src/core/calculator.py',
        content: `def run_user_formula(formula_str: str):
    """Evaluates arbitrary user arithmetic formulas."""
    # Security risk: dangerous eval
    return eval(formula_str)
`
      },
      {
        path: 'tests/test_calculator.py',
        content: `def test_run_user_formula():
    pass
`
      }
    ],
    coverage: 40,
    history: 'feat: add dynamic formula evaluation'
  },
  fail_dup: {
    title: 'feat: add calculate discount function',
    branch: 'feat/duplicate-discount',
    files: [
      {
        path: 'src/billing/discount.py',
        content: `def calculate_discount(price: float, discount_rate: float) -> float:
    """Calculates discount on price."""
    return price * (1.0 - discount_rate)
`
      },
      {
        path: 'tests/test_discount.py',
        content: `def test_calculate_discount():
    pass
`
      }
    ],
    coverage: 85,
    history: 'test: add test, feat: add discount'
  }
}

const PRESET_LABELS = {
  pass: { label: 'Valid feature', icon: 'checkCircle', color: 'var(--pass)' },
  review: { label: 'Missing docs', icon: 'alert', color: 'var(--review)' },
  fail_security: { label: 'Security flaw', icon: 'lock', color: 'var(--fail)' },
  fail_dup: { label: 'Redundant logic', icon: 'layers', color: 'var(--fail)' }
}

const LANGUAGES = { py: 'Python', js: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', json: 'JSON', md: 'Markdown', txt: 'Plain Text', yml: 'YAML', yaml: 'YAML' }

const newPrId = () => `PR-${Math.floor(Math.random() * 9000 + 1000)}`

const isTestFile = path => path.startsWith('tests/') || path.split('/').pop().startsWith('test_')

/**
 * Inserts a generated docstring directly below the `def` line of `funcName`.
 * Returns { content } on success, or { error } explaining why it could not be inserted.
 */
function insertDocstring(source, funcName, drafted) {
  const lines = source.split('\n')
  const defRe = new RegExp(`^(\\s*)(async\\s+)?def\\s+${funcName}\\s*\\(`)
  const defIdx = lines.findIndex(l => defRe.test(l))
  if (defIdx === -1) return { error: `Function ${funcName}() was not found in this file.` }

  // The signature may span several lines; find the line that ends with ':'.
  let sigEnd = defIdx
  while (sigEnd < lines.length && !lines[sigEnd].replace(/#.*$/, '').trimEnd().endsWith(':')) sigEnd++
  if (sigEnd >= lines.length) return { error: `Could not find the end of ${funcName}()'s signature.` }

  const next = lines.slice(sigEnd + 1).find(l => l.trim() !== '')
  if (next && /^\s*[rRuU]?("""|''')/.test(next)) return { error: `${funcName}() already has a docstring.` }

  const indent = lines[defIdx].match(/^\s*/)[0] + '    '

  // Normalise the drafted text: strip code fences and quotes, then dedent.
  let body = drafted.trim().replace(/^```(?:python)?\s*|\s*```$/g, '').trim()
  body = body.replace(/^[rRuU]?("""|''')/, '').replace(/("""|''')$/, '')
  let docLines = body.split('\n')
  while (docLines.length && !docLines[0].trim()) docLines.shift()
  while (docLines.length && !docLines[docLines.length - 1].trim()) docLines.pop()
  if (!docLines.length) return { error: 'The generated docstring is empty.' }
  const rest = docLines.slice(1).filter(l => l.trim())
  const minIndent = rest.length ? Math.min(...rest.map(l => l.match(/^\s*/)[0].length)) : 0
  docLines = [docLines[0].trim(), ...docLines.slice(1).map(l => l.slice(minIndent).trimEnd())]

  const block = docLines.length === 1
    ? [`${indent}"""${docLines[0]}"""`]
    : [`${indent}"""${docLines[0]}`, ...docLines.slice(1).map(l => (l ? indent + l : '')), `${indent}"""`]

  lines.splice(sigEnd + 1, 0, ...block)
  return { content: lines.join('\n') }
}

export default function SubmitPR() {
  const navigate = useNavigate()

  // Repository tree
  const [repoTree, setRepoTree] = useState([])
  const [loadingTree, setLoadingTree] = useState(true)
  const [treeError, setTreeError] = useState(null)
  const [expandedFolders, setExpandedFolders] = useState({ src: true, 'src/core': true, tests: true })

  // PR metadata
  const [prId, setPrId] = useState(newPrId)
  const [branch, setBranch] = useState('feat/governed-change')
  const [author, setAuthor] = useState('developer-1')
  const [commitMessage, setCommitMessage] = useState(PRESETS.pass.title)
  const [coveragePct, setCoveragePct] = useState(90)
  const [commitHistory, setCommitHistory] = useState(PRESETS.pass.history)
  const [activePreset, setActivePreset] = useState('pass')

  // Editor buffers (path -> content) and the on-disk content of files opened from the repo.
  // A file is part of the PR only if it is new or differs from its on-disk original.
  const [files, setFiles] = useState({})
  const [originals, setOriginals] = useState({})

  // Open tabs in IDE
  const [openTabs, setOpenTabs] = useState([])
  const [activeTab, setActiveTab] = useState(null)

  // Evaluation & Merge states
  const [evaluating, setEvaluating] = useState(false)
  const [report, setReport] = useState(null)
  const [evaluatedSnapshot, setEvaluatedSnapshot] = useState(null)
  const [evalError, setEvalError] = useState(null)
  const [merging, setMerging] = useState(false)
  const [mergeResult, setMergeResult] = useState(null)
  const toast = useToast()
  // Transient feedback goes to toasts; persistent state (report, merge) stays in the side panel.
  const setNotice = ({ ok, text }) => (ok ? toast.success(text) : toast.error(text))

  const gutterRef = useRef(null)
  const textareaRef = useRef(null)

  // Load repo tree and the default scenario on first render
  useEffect(() => {
    loadTree()
    applyPreset('pass')
  }, [])

  // Paths that exist in the repository on disk; anything changed and not here is a new file.
  const repoPaths = useMemo(() => {
    const set = new Set()
    const walk = items => items.forEach(i => (i.type === 'directory' ? walk(i.children || []) : set.add(i.path)))
    walk(repoTree)
    return set
  }, [repoTree])

  const changedPaths = useMemo(
    () => Object.keys(files).filter(p => originals[p] === undefined || originals[p] !== files[p]).sort(),
    [files, originals]
  )

  // Everything that influences the gate decision; if it changes, the last report is stale.
  const snapshot = useMemo(
    () => JSON.stringify([changedPaths.map(p => [p, files[p]]), coveragePct, commitHistory]),
    [changedPaths, files, coveragePct, commitHistory]
  )
  const isStale = Boolean(report && evaluatedSnapshot !== snapshot && !mergeResult)
  const canMerge = Boolean(report && report.decision !== 'FAIL' && !isStale && !mergeResult)

  async function loadTree() {
    setLoadingTree(true)
    setTreeError(null)
    try {
      const res = await getRepoTree()
      setRepoTree(res.tree || [])
    } catch (e) {
      setTreeError(e.message)
    } finally {
      setLoadingTree(false)
    }
  }

  function toggleFolder(folderPath) {
    setExpandedFolders(prev => ({ ...prev, [folderPath]: !prev[folderPath] }))
  }

  function showTab(path) {
    setOpenTabs(t => (t.includes(path) ? t : [...t, path]))
    setActiveTab(path)
  }

  async function openFile(filePath) {
    if (files[filePath] !== undefined) {
      showTab(filePath)
      return
    }
    try {
      const fileData = await getRepoFile(filePath)
      setFiles(prev => ({ ...prev, [filePath]: fileData.content }))
      setOriginals(prev => ({ ...prev, [filePath]: fileData.content }))
      showTab(filePath)
    } catch (e) {
      setNotice({ ok: false, text: `Could not open ${filePath}: ${e.message}` })
    }
  }

  function closeTab(filePath, e) {
    e.stopPropagation()
    const nextTabs = openTabs.filter(t => t !== filePath)
    setOpenTabs(nextTabs)
    if (activeTab === filePath) {
      setActiveTab(nextTabs.length > 0 ? nextTabs[nextTabs.length - 1] : null)
    }
  }

  function updateFile(path, content) {
    setFiles(prev => ({ ...prev, [path]: content }))
  }

  async function handleCreateNewFile() {
    const filename = prompt('Enter relative file path (e.g., src/services/auth_helper.py):', 'src/new_module.py')
    if (!filename) return
    const cleanPath = filename.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
    if (!cleanPath) return
    if (files[cleanPath] !== undefined) {
      showTab(cleanPath)
      return
    }
    try {
      // If it already exists in the repo, open it instead of overwriting it.
      await getRepoFile(cleanPath)
      await openFile(cleanPath)
      setNotice({ ok: true, text: `${cleanPath} already exists, so it was opened for editing.` })
    } catch {
      updateFile(cleanPath, '# New Python module\n\ndef run():\n    pass\n')
      showTab(cleanPath)
    }
  }

  async function handleCreateNewFolder() {
    const foldername = prompt('Enter relative folder path (e.g., src/services):', 'src/services')
    if (!foldername || !foldername.trim()) return
    try {
      await createRepoFolder(foldername.trim())
      await loadTree()
      setNotice({ ok: true, text: `Folder ${foldername.trim()} created.` })
    } catch (e) {
      setNotice({ ok: false, text: e.message })
    }
  }

  async function handleResetRepo() {
    if (!confirm('Reset dummy repository and externalized memory back to initial seed state?')) return
    try {
      await resetRepo()
      await loadTree()
      applyPreset(activePreset || 'pass')
      setNotice({ ok: true, text: 'Dummy repository reset to its initial state.' })
    } catch (e) {
      setNotice({ ok: false, text: e.message })
    }
  }

  function clearResults() {
    setReport(null)
    setEvaluatedSnapshot(null)
    setEvalError(null)
    setMergeResult(null)
  }

  function applyPreset(presetKey) {
    const p = PRESETS[presetKey]
    if (!p) return
    setActivePreset(presetKey)
    setPrId(newPrId())
    setCommitMessage(p.title)
    setBranch(p.branch)
    setCoveragePct(p.coverage)
    setCommitHistory(p.history)

    const buffers = {}
    p.files.forEach(f => { buffers[f.path] = f.content })
    const tabs = p.files.map(f => f.path)
    setFiles(buffers)
    setOriginals({})
    setOpenTabs(tabs)
    setActiveTab(tabs[0] || null)
    clearResults()
  }

  function startNextPR() {
    setPrId(newPrId())
    setActivePreset(null)
    clearResults()
  }

  async function handleRunEvaluation() {
    if (changedPaths.length === 0) {
      setEvalError('No changes to evaluate. Edit a file, create a new one, or load a preset scenario.')
      return
    }
    setEvaluating(true)
    clearResults()

    const changed = []
    const tests = []
    changedPaths.forEach(filename => {
      (isTestFile(filename) ? tests : changed).push({ filename, content: files[filename] })
    })

    const pct = Number(coveragePct)
    const payload = {
      repo_name: 'dummy_repo',
      pr_id: prId,
      author: author.trim() || 'developer',
      commit_message: commitMessage,
      changed_files: changed,
      test_files: tests,
      coverage_pct: Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : 0,
      commit_history: commitHistory ? commitHistory.split(',').map(s => s.trim()).filter(Boolean) : []
    }

    const sentSnapshot = snapshot
    try {
      const res = await evaluatePR(payload)
      setReport(res)
      setEvaluatedSnapshot(sentSnapshot)
      const kind = { PASS: 'success', REVIEW: 'warning', FAIL: 'error' }[res.decision] || 'info'
      toast[kind](res.summary, { title: `Gate decision: ${res.decision}` })
    } catch (err) {
      setEvalError(err.message)
      toast.error(err.message, { title: 'Evaluation failed' })
    } finally {
      setEvaluating(false)
    }
  }

  async function handleMergeToRepo() {
    if (!canMerge) return
    setMerging(true)
    try {
      const res = await mergePR({
        pr_id: prId,
        author: author.trim() || 'developer',
        commit_message: commitMessage,
        branch,
        changed_files: changedPaths.map(filename => ({ filename, content: files[filename] }))
      })
      setMergeResult(res)
      toast.success(`Commit ${res.commit?.commit_hash ?? ''} written to ${res.commit?.branch ?? 'main'}.`, { title: 'Pull request merged' })
      // Merged files are now on disk: their current content becomes the new baseline.
      setOriginals(prev => ({ ...prev, ...Object.fromEntries(changedPaths.map(p => [p, files[p]])) }))
      await loadTree()
    } catch (err) {
      setNotice({ ok: false, text: `Merge failed: ${err.message}` })
    } finally {
      setMerging(false)
    }
  }

  function handleInsertDocstring(doc) {
    // Prefer the file the generator reported; otherwise find the function in any open buffer.
    const defRe = new RegExp(`(^|\\n)\\s*(async\\s+)?def\\s+${doc.function}\\s*\\(`)
    const path = files[doc.file] !== undefined
      ? doc.file
      : Object.keys(files).find(p => defRe.test(files[p]))
    if (!path) {
      setNotice({ ok: false, text: `Could not find ${doc.function}() in the files of this PR.` })
      return
    }
    const result = insertDocstring(files[path], doc.function, doc.drafted_docstring)
    if (result.error) {
      setNotice({ ok: false, text: result.error })
      return
    }
    updateFile(path, result.content)
    showTab(path)
    setNotice({ ok: true, text: `Docstring inserted into ${doc.function}() in ${path}. Re-run the evaluation to confirm.` })
  }

  function handleEditorKeyDown(e) {
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    const ta = e.currentTarget
    const { selectionStart: start, selectionEnd: end, value } = ta
    updateFile(activeTab, value.slice(0, start) + '    ' + value.slice(end))
    requestAnimationFrame(() => {
      ta.selectionStart = ta.selectionEnd = start + 4
    })
  }

  // Render tree node
  function renderTreeNode(item, depth = 0) {
    if (item.type === 'directory') {
      const isExpanded = Boolean(expandedFolders[item.path])
      return (
        <div key={item.path}>
          <div
            {...clickable(() => toggleFolder(item.path))}
            aria-expanded={isExpanded}
            className="tree-node folder"
            style={{ paddingLeft: 8 + depth * 14, fontWeight: 500 }}
          >
            <Icon name="chevronRight" size={13}
              style={{ color: 'var(--text-dim)', transform: isExpanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s', flexShrink: 0 }} />
            <Icon name="folder" size={14} className="tree-icon" />
            <span className="truncate">{item.name}</span>
          </div>
          {isExpanded && item.children && (
            <div>{item.children.map(child => renderTreeNode(child, depth + 1))}</div>
          )}
        </div>
      )
    }

    const isChanged = changedPaths.includes(item.path)
    const isActive = activeTab === item.path

    return (
      <div
        key={item.path}
        {...clickable(() => openFile(item.path))}
        className={`tree-node${isActive ? ' active' : ''}`}
        style={{ paddingLeft: 27 + depth * 14, fontFamily: 'var(--mono)', fontSize: 12 }}
      >
        <Icon name={isTestFile(item.path) ? 'testTube' : 'fileText'} size={14} className="tree-icon" />
        <span className="truncate" style={{ flex: 1 }}>{item.name}</span>
        {isChanged && (
          <span title="Modified in this PR" style={{ fontSize: 10, color: 'var(--review)', fontWeight: 700 }}>M</span>
        )}
      </div>
    )
  }

  const activeContent = activeTab ? (files[activeTab] ?? '') : ''
  const lineCount = activeContent.split('\n').length
  const language = activeTab ? (LANGUAGES[activeTab.split('.').pop()?.toLowerCase()] || 'Plain Text') : ''
  const minCoverage = report?.test_metrics?.min_required_coverage
  const tone = report ? { PASS: 'pass', REVIEW: 'review', FAIL: 'fail' }[report.decision] || 'review' : null

  return (
    <div className="ide">
      {/* PR header */}
      <div className="card" style={{ padding: '14px 16px', marginBottom: 14 }}>
        <div className="row wrap" style={{ justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
          <div className="row" style={{ gap: 10, flex: 1, minWidth: 300 }}>
            <span className="chip chip-accent mono" style={{ flexShrink: 0 }}>
              <Icon name="pullRequest" size={13} />{prId}
            </span>
            <input
              value={commitMessage}
              onChange={e => setCommitMessage(e.target.value)}
              placeholder="Commit / PR title…"
              aria-label="PR title"
              style={{ flex: 1, fontSize: 13.5, fontWeight: 500 }}
            />
          </div>

          <div className="row wrap" style={{ gap: 8 }}>
            <div className="segmented" role="group" aria-label="Demo scenarios">
              {Object.entries(PRESET_LABELS).map(([k, p]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => applyPreset(k)}
                  aria-pressed={activePreset === k}
                  className={`seg-btn${activePreset === k ? ' active' : ''}`}
                  style={{ fontSize: 12, padding: '6px 10px' }}
                  title={`Load the "${p.label}" demo scenario`}
                >
                  <Icon name={p.icon} size={13} style={{ color: p.color }} />
                  {p.label}
                </button>
              ))}
            </div>

            <Btn icon="shield" loading={evaluating} onClick={handleRunEvaluation} disabled={merging}>
              {evaluating ? 'Analyzing…' : 'Evaluate quality gate'}
            </Btn>
          </div>
        </div>

        <div className="pr-fields" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 110px 2fr', gap: 10 }}>
          {[
            { label: 'Author', value: author, set: setAuthor },
            { label: 'Branch', value: branch, set: setBranch, mono: true },
          ].map(f => (
            <label key={f.label} className="stack field-label" style={{ gap: 4 }}>
              {f.label}
              <input value={f.value} onChange={e => f.set(e.target.value)}
                style={{ fontSize: 12.5, padding: '6px 10px', textTransform: 'none', letterSpacing: 0, fontWeight: 400, fontFamily: f.mono ? 'var(--mono)' : undefined }} />
            </label>
          ))}
          <label className="stack field-label" style={{ gap: 4 }}>
            Coverage %
            <input type="number" min={0} max={100} value={coveragePct} onChange={e => setCoveragePct(e.target.value)}
              style={{ fontSize: 12.5, padding: '6px 10px', fontWeight: 400 }} />
          </label>
          <label className="stack field-label" style={{ gap: 4, gridColumn: 'span 1' }}>
            Commit history (comma-separated, oldest first)
            <input value={commitHistory} onChange={e => setCommitHistory(e.target.value)} placeholder="test: add test, feat: implement feature"
              style={{ fontSize: 12.5, padding: '6px 10px', textTransform: 'none', letterSpacing: 0, fontWeight: 400 }} />
          </label>
        </div>
      </div>

      <div className="ide-grid">
        {/* 1. File explorer */}
        <div className="ide-panel">
          <div className="ide-head">
            <span className="ide-label">Repository</span>
            <div className="row" style={{ gap: 2 }}>
              {[
                { title: 'New file', icon: 'plus', onClick: handleCreateNewFile },
                { title: 'New folder', icon: 'folder', onClick: handleCreateNewFolder },
                { title: 'Reset repository', icon: 'refresh', onClick: handleResetRepo },
              ].map(b => (
                <button key={b.title} type="button" className="ide-tool" title={b.title} aria-label={b.title} onClick={b.onClick}>
                  <Icon name={b.icon} size={15} />
                </button>
              ))}
            </div>
          </div>

          <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="field-label">Changes in this PR</span>
              <span className="tab-count">{changedPaths.length}</span>
            </div>
            {changedPaths.length === 0 ? (
              <div className="dim" style={{ fontSize: 11.5 }}>No changes yet.</div>
            ) : (
              <div className="row wrap" style={{ gap: 4 }}>
                {changedPaths.map(f => {
                  const added = !repoPaths.has(f)
                  return (
                    <span
                      key={f}
                      {...clickable(() => openFile(f))}
                      title={`${added ? 'Added' : 'Modified'}: ${f}`}
                      className="change-chip"
                      style={{ color: activeTab === f ? 'var(--accent-text)' : 'var(--text)' }}
                    >
                      <span style={{ color: added ? 'var(--pass)' : 'var(--review)', fontWeight: 700 }}>{added ? 'A' : 'M'}</span>
                      {f.split('/').pop()}
                    </span>
                  )
                })}
              </div>
            )}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
            {loadingTree ? (
              <div className="stack" style={{ gap: 10, padding: '8px 14px' }}>
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} height={12} width={`${55 + ((i * 17) % 40)}%`} style={{ marginLeft: (i % 3) * 12 }} />
                ))}
              </div>
            ) : treeError ? (
              <div style={{ padding: 12 }}>
                <Alert tone="fail">{treeError}</Alert>
                <Btn variant="ghost" size="sm" icon="refresh" onClick={loadTree} style={{ marginTop: 8 }}>Retry</Btn>
              </div>
            ) : repoTree.map(item => renderTreeNode(item))}
          </div>

          <div className="row dim" style={{ padding: '8px 12px', borderTop: '1px solid var(--border)', fontSize: 11.5, gap: 6, minWidth: 0 }}>
            <Icon name="gitMerge" size={13} />
            <span className="truncate mono">{branch || '—'}</span>
          </div>
        </div>

        {/* 2. Code editor */}
        <div className="ide-panel">
          <div className="editor-tabs" role="tablist">
            {openTabs.length === 0 ? (
              <span className="dim" style={{ fontSize: 12, padding: '11px 16px' }}>
                No files open. Click a file in the explorer or create a new one.
              </span>
            ) : (
              openTabs.map(t => (
                <div
                  key={t}
                  role="tab"
                  tabIndex={0}
                  aria-selected={activeTab === t}
                  title={t}
                  className={`editor-tab${activeTab === t ? ' active' : ''}`}
                  onClick={() => setActiveTab(t)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActiveTab(t) } }}
                >
                  <Icon name={isTestFile(t) ? 'testTube' : 'fileText'} size={13} style={{ color: 'var(--text-dim)' }} />
                  <span>{t.split('/').pop()}</span>
                  {changedPaths.includes(t) && <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--review)' }} title="Modified" />}
                  <button type="button" className="editor-tab-close" aria-label={`Close ${t}`} onClick={e => closeTab(t, e)}>
                    <Icon name="x" size={13} />
                  </button>
                </div>
              ))
            )}
          </div>

          {activeTab && (
            <div className="editor-info">
              <span className="truncate">{activeTab}</span>
              <span style={{ whiteSpace: 'nowrap' }}>{lineCount} lines · {language}</span>
            </div>
          )}

          <div className="editor-body">
            {activeTab ? (
              <>
                {/* Line numbers gutter: scroll is synced to the textarea */}
                <div ref={gutterRef} aria-hidden="true" className="editor-gutter">
                  {Array.from({ length: lineCount }).map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                  <div style={{ height: 40 }} />
                </div>

                <textarea
                  ref={textareaRef}
                  className="editor-textarea"
                  value={activeContent}
                  onChange={e => updateFile(activeTab, e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  onScroll={e => { if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop }}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                  aria-label={`Editor for ${activeTab}`}
                  placeholder="Type code here…"
                />
              </>
            ) : (
              <div style={{ display: 'grid', placeItems: 'center', width: '100%' }}>
                <Empty icon="code" message="Select a file from the repository tree or load a preset scenario above." />
              </div>
            )}
          </div>
        </div>

        {/* 3. Quality gate results */}
        <div className="ide-panel">
          <div className="ide-head">
            <span className="ide-label row" style={{ gap: 6 }}><Icon name="shield" size={14} />Governance quality gate</span>
            {report && <Badge decision={report.decision} />}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 14 }} aria-live="polite">
            {mergeResult && (
              <div className="alert alert-pass fade-in" style={{ display: 'block', marginBottom: 14 }}>
                <div className="row" style={{ fontWeight: 700, fontSize: 14 }}>
                  <Icon name="gitMerge" size={16} /> Merged to main repository
                </div>
                <div style={{ fontSize: 12, marginTop: 6, color: 'var(--text)' }}>
                  Commit <code>{mergeResult.commit?.commit_hash}</code> created on branch <code>{mergeResult.commit?.branch}</code>.
                </div>
                <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                  Externalized memory updated with {mergeResult.indexed_functions} indexed functions.
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <Btn variant="ghost" size="sm" icon="database" onClick={() => navigate('/context')}>View repo memory</Btn>
                  <Btn variant="ghost" size="sm" icon="plus" onClick={startNextPR}>Start next PR</Btn>
                </div>
              </div>
            )}

            {evalError && <Alert tone="fail" style={{ marginBottom: 14 }}>{evalError}</Alert>}

            {!report && !evaluating && !mergeResult && !evalError && (
              <div className="empty" style={{ padding: '36px 10px' }}>
                <div className="empty-icon" style={{ background: 'var(--accent-bg)', borderColor: 'var(--accent-border)', color: 'var(--accent-text)' }}>
                  <Icon name="shield" size={22} />
                </div>
                <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6, color: 'var(--text)' }}>Ready to evaluate</div>
                <div style={{ fontSize: 12.5 }}>
                  Edit code in the IDE, then click <strong>Evaluate quality gate</strong> to run AST code review, TDD enforcement, doc generation and duplicate checks.
                </div>
              </div>
            )}

            {evaluating && (
              <div style={{ padding: '24px 6px' }}>
                <div className="row" style={{ gap: 10, fontWeight: 600, fontSize: 13.5 }}>
                  <Spinner inline /> Running CI/CD quality pipeline…
                </div>
                <div className="pipeline-steps">
                  {[
                    ['code', 'Parsing AST'],
                    ['alert', 'Checking static rules'],
                    ['testTube', 'Validating coverage & TDD'],
                    ['layers', 'Scanning for duplicates'],
                    ['fileText', 'Drafting documentation'],
                  ].map(([icon, label]) => (
                    <div key={label} className="pipeline-step">
                      <Icon name={icon} size={14} />
                      <span style={{ width: 170 }}>{label}</span>
                      <div className="skeleton" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {report && (
              <div className="fade-in">
                {isStale && (
                  <Alert tone="review" style={{ marginBottom: 14 }}>
                    The code changed since this evaluation. Re-run <strong>Evaluate quality gate</strong> before merging.
                  </Alert>
                )}

                <div className="decision-hero" style={{
                  padding: '12px 14px', marginBottom: 14, gap: 12,
                  '--hero-color': `var(--${tone})`, '--hero-bg': `var(--${tone}-bg)`, '--hero-border': `var(--${tone}-border)`,
                }}>
                  <div className="decision-hero-icon" style={{ width: 36, height: 36 }}>
                    <Icon name={{ pass: 'checkCircle', review: 'eye', fail: 'xCircle' }[tone]} size={18} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{report.summary}</div>
                    <Btn variant="link" size="sm" onClick={() => navigate(`/status/${encodeURIComponent(report.pr_id)}`)}
                      style={{ padding: '2px 0', marginTop: 2 }}>
                      Full report <Icon name="arrowRight" size={13} />
                    </Btn>
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 8, marginBottom: 14, gridTemplateColumns: '1fr 1fr' }}>
                  <div className="gate-metric">
                    <div className="gate-metric-value" style={{ color: (report.test_metrics.coverage_pct ?? 0) >= (minCoverage ?? 0) ? 'var(--pass)' : 'var(--fail)' }}>
                      {report.test_metrics.coverage_pct ?? 0}%
                    </div>
                    <div className="gate-metric-label">Coverage{minCoverage != null ? ` (min ${minCoverage}%)` : ''}</div>
                  </div>
                  <div className="gate-metric">
                    <div className="gate-metric-value" style={{ color: (report.doc_metrics.doc_coverage_pct ?? 0) >= 100 ? 'var(--pass)' : 'var(--review)' }}>
                      {report.doc_metrics.doc_coverage_pct ?? 0}%
                    </div>
                    <div className="gate-metric-label">Doc coverage</div>
                  </div>
                </div>

                {report.decision !== 'FAIL' && !mergeResult && (
                  <Btn variant="success" icon="gitMerge" loading={merging} onClick={handleMergeToRepo}
                    disabled={!canMerge} className="btn-block" style={{ marginBottom: 14, padding: 11 }}>
                    {merging ? 'Writing to repository…' : 'Merge pull request to main'}
                  </Btn>
                )}
                {report.decision === 'FAIL' && (
                  <Alert tone="fail" style={{ marginBottom: 14 }}>
                    Merge blocked by policy. Resolve the errors below and re-evaluate.
                  </Alert>
                )}

                <div style={{ marginBottom: 16 }}>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="ide-label">Findings</span>
                    <span className="tab-count">{report.findings.length}</span>
                  </div>
                  {report.findings.length === 0 ? (
                    <Alert tone="pass">No defects, security flaws, or duplicate violations.</Alert>
                  ) : (
                    <div className="stack" style={{ gap: 8 }}>
                      {report.findings.map((f, i) => (
                        <div key={i} className="card finding" style={{ '--sev': toneColor(f.severity), padding: '10px 12px 10px 16px', fontSize: 12.5, boxShadow: 'none', borderRadius: 10 }}>
                          <div className="row" style={{ justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                            <span className="mono dim truncate" style={{ fontSize: 10.5 }}>{f.file}{f.line ? `:${f.line}` : ''}</span>
                            <Badge decision={f.severity} />
                          </div>
                          <div style={{ wordBreak: 'break-word' }}>{f.message}</div>
                          {f.suggestion && (
                            <div className="suggestion" style={{ fontSize: 11.5, marginTop: 8, padding: '6px 9px' }}>
                              <Icon name="bulb" size={13} /><span style={{ wordBreak: 'break-word' }}>{f.suggestion}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {report.generated_docs?.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="ide-label">Auto-generated docstrings</span>
                      <span className="tab-count">{report.generated_docs.length}</span>
                    </div>
                    <div className="stack" style={{ gap: 8 }}>
                      {report.generated_docs.map((d, i) => (
                        <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                          <div className="row" style={{ justifyContent: 'space-between', gap: 8, padding: '6px 8px 6px 10px', background: 'var(--surface-2)' }}>
                            <span className="mono" style={{ fontSize: 11.5, color: 'var(--accent-text)' }}>{d.function}()</span>
                            <Btn variant="ghost" size="sm" icon="plus" onClick={() => handleInsertDocstring(d)} style={{ padding: '3px 8px', fontSize: 11 }}>
                              Insert into code
                            </Btn>
                          </div>
                          <pre className="code-block doc" style={{ border: 'none', borderRadius: 0, fontSize: 11, padding: '8px 10px' }}>
                            {d.drafted_docstring}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {report.remediation_steps?.length > 0 && (
                  <div>
                    <div className="ide-label" style={{ marginBottom: 8 }}>Remediation guidance</div>
                    <div className="stack" style={{ gap: 6 }}>
                      {report.remediation_steps.map((step, i) => (
                        <div key={i} className="step" style={{ padding: '8px 10px', fontSize: 12, wordBreak: 'break-word' }}>
                          <div className="step-num" style={{ width: 20, height: 20, fontSize: 10 }}>{i + 1}</div>
                          <div>{step}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
