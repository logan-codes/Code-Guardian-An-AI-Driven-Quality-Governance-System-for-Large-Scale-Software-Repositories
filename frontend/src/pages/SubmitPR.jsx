import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  evaluatePR,
  getRepoTree,
  getRepoFile,
  createRepoFolder,
  mergePR,
  resetRepo
} from '../api'
import { Card, PageTitle, Btn, Badge, Tag, Spinner } from '../components/ui'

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

export default function SubmitPR() {
  const navigate = useNavigate()

  // Repository tree
  const [repoTree, setRepoTree] = useState([])
  const [loadingTree, setLoadingTree] = useState(true)
  const [expandedFolders, setExpandedFolders] = useState({ src: true, 'src/core': true, tests: true })

  // PR & IDE state
  const [prId, setPrId] = useState(`PR-${Math.floor(Math.random() * 900 + 100)}`)
  const [branch, setBranch] = useState('feat/governed-change')
  const [author, setAuthor] = useState('developer-1')
  const [commitMessage, setCommitMessage] = useState(PRESETS.pass.title)
  const [coveragePct, setCoveragePct] = useState(90)
  const [commitHistory, setCommitHistory] = useState(PRESETS.pass.history)

  // Staged / modified files in PR (path -> content)
  const [stagedFiles, setStagedFiles] = useState({})

  // Open tabs in IDE
  const [openTabs, setOpenTabs] = useState([])
  const [activeTab, setActiveTab] = useState(null)

  // Evaluation & Merge states
  const [evaluating, setEvaluating] = useState(false)
  const [report, setReport] = useState(null)
  const [evalError, setEvalError] = useState(null)
  const [merging, setMerging] = useState(false)
  const [mergeResult, setMergeResult] = useState(null)

  // Load repo tree on init
  useEffect(() => {
    loadTree()
    // Load default preset into editor
    applyPreset('pass')
  }, [])

  async function loadTree() {
    setLoadingTree(true)
    try {
      const res = await getRepoTree()
      setRepoTree(res.tree || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoadingTree(false)
    }
  }

  function toggleFolder(folderPath) {
    setExpandedFolders(prev => ({ ...prev, [folderPath]: !prev[folderPath] }))
  }

  async function openFile(filePath) {
    // If already in staged, open from staged
    if (stagedFiles[filePath] !== undefined) {
      if (!openTabs.includes(filePath)) setOpenTabs(t => [...t, filePath])
      setActiveTab(filePath)
      return
    }
    // Else fetch from repo disk
    try {
      const fileData = await getRepoFile(filePath)
      setStagedFiles(prev => ({ ...prev, [filePath]: fileData.content }))
      if (!openTabs.includes(filePath)) setOpenTabs(t => [...t, filePath])
      setActiveTab(filePath)
    } catch (e) {
      console.error(e)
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

  function updateActiveFileContent(newContent) {
    if (!activeTab) return
    setStagedFiles(prev => ({ ...prev, [activeTab]: newContent }))
  }

  function handleCreateNewFile() {
    const filename = prompt('Enter relative file path (e.g., src/services/auth_helper.py):', 'src/new_module.py')
    if (!filename) return
    const cleanPath = filename.trim().replace(/^\/+|\/+$/g, '')
    setStagedFiles(prev => ({ ...prev, [cleanPath]: '# New Python module\n\ndef run():\n    pass\n' }))
    if (!openTabs.includes(cleanPath)) setOpenTabs(t => [...t, cleanPath])
    setActiveTab(cleanPath)
  }

  async function handleCreateNewFolder() {
    const foldername = prompt('Enter relative folder path (e.g., src/services):', 'src/services')
    if (!foldername) return
    try {
      await createRepoFolder(foldername.trim())
      loadTree()
    } catch (e) {
      alert(e.message)
    }
  }

  async function handleResetRepo() {
    if (!confirm('Reset dummy repository and externalized memory back to initial seed state?')) return
    await resetRepo()
    await loadTree()
    setReport(null)
    setMergeResult(null)
    alert('Dummy repository reset to initial state.')
  }

  function applyPreset(presetKey) {
    const p = PRESETS[presetKey]
    if (!p) return
    setCommitMessage(p.title)
    setBranch(p.branch)
    setCoveragePct(p.coverage)
    setCommitHistory(p.history)

    const newStaged = {}
    const tabs = []
    p.files.forEach(f => {
      newStaged[f.path] = f.content
      tabs.push(f.path)
    })
    setStagedFiles(newStaged)
    setOpenTabs(tabs)
    setActiveTab(tabs[0] || null)
    setReport(null)
    setMergeResult(null)
  }

  async function handleRunEvaluation() {
    setEvaluating(true)
    setEvalError(null)
    setReport(null)
    setMergeResult(null)

    try {
      const changed = []
      const tests = []

      Object.entries(stagedFiles).forEach(([filename, content]) => {
        if (filename.startsWith('tests/') || filename.includes('test_')) {
          tests.push({ filename, content })
        } else {
          changed.push({ filename, content })
        }
      })

      const payload = {
        repo_name: 'dummy_repo',
        pr_id: prId,
        author: author,
        commit_message: commitMessage,
        changed_files: changed,
        test_files: tests,
        coverage_pct: parseFloat(coveragePct) || 0,
        commit_history: commitHistory ? commitHistory.split(',').map(s => s.trim()) : []
      }

      const res = await evaluatePR(payload)
      setReport(res)
    } catch (err) {
      setEvalError(err.message)
    } finally {
      setEvaluating(false)
    }
  }

  async function handleMergeToRepo() {
    if (!report || report.decision === 'FAIL') {
      alert('Cannot merge: PR has failed quality governance checks.')
      return
    }
    setMerging(true)
    try {
      const changed = Object.entries(stagedFiles).map(([filename, content]) => ({ filename, content }))
      const res = await mergePR({
        pr_id: prId,
        author: author,
        commit_message: commitMessage,
        branch: branch,
        changed_files: changed
      })
      setMergeResult(res)
      await loadTree()
    } catch (err) {
      alert(`Merge failed: ${err.message}`)
    } finally {
      setMerging(false)
    }
  }

  function applyDocstringToActiveFile(docstring) {
    if (!activeTab || !docstring) return
    const current = stagedFiles[activeTab] || ''
    // Simple prepend or top-level docstring insertion
    const updated = current + '\n\n# Auto-Generated Documentation:\n' + docstring + '\n'
    updateActiveFileContent(updated)
    alert('Appended auto-generated docstring into the editor!')
  }

  // Render tree node
  function renderTreeNode(item, depth = 0) {
    if (item.type === 'directory') {
      const isExpanded = Boolean(expandedFolders[item.path])
      return (
        <div key={item.path}>
          <div
            onClick={() => toggleFolder(item.path)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 8px',
              paddingLeft: `${8 + depth * 14}px`,
              cursor: 'pointer',
              color: 'var(--text)',
              fontSize: 12.5,
              fontWeight: 500,
              userSelect: 'none'
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{isExpanded ? '▼' : '▶'}</span>
            <span>📁</span>
            <span>{item.name}</span>
          </div>
          {isExpanded && item.children && (
            <div>{item.children.map(child => renderTreeNode(child, depth + 1))}</div>
          )}
        </div>
      )
    }

    const isStaged = stagedFiles[item.path] !== undefined
    const isActive = activeTab === item.path

    return (
      <div
        key={item.path}
        onClick={() => openFile(item.path)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 8px',
          paddingLeft: `${24 + depth * 14}px`,
          cursor: 'pointer',
          background: isActive ? 'var(--accent-bg)' : 'transparent',
          color: isActive ? 'var(--info)' : 'var(--text)',
          fontSize: 12.5,
          fontFamily: 'JetBrains Mono, monospace'
        }}
        onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--surface-2)' }}
        onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
          <span>📄</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {item.name}
          </span>
        </div>
        {isStaged && (
          <span style={{ fontSize: 10, color: 'var(--review)', fontWeight: 700 }}>●</span>
        )}
      </div>
    )
  }

  const activeContent = activeTab ? (stagedFiles[activeTab] ?? '') : ''
  const lineCount = activeContent.split('\n').length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 100px)', minHeight: 650 }}>
      {/* Top Header / PR Controls */}
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '12px 16px',
        marginBottom: 14,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 320 }}>
          <div style={{
            background: 'var(--surface-2)',
            padding: '4px 8px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 700,
            fontFamily: 'JetBrains Mono, monospace',
            color: 'var(--info)'
          }}>
            {prId}
          </div>
          <input
            value={commitMessage}
            onChange={e => setCommitMessage(e.target.value)}
            placeholder="Commit / PR title..."
            style={{ flex: 1, height: 34, fontSize: 13 }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Preset Buttons */}
          <div style={{ display: 'flex', gap: 4, background: 'var(--surface-2)', padding: 3, borderRadius: 6 }}>
            {Object.entries({
              pass: '✅ Valid Feature',
              review: '⚠️ Missing Docs',
              fail_security: '🚫 Security Flaw',
              fail_dup: '🔁 Redundant Logic'
            }).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => applyPreset(k)}
                style={{
                  padding: '4px 8px',
                  borderRadius: 4,
                  fontSize: 11,
                  fontWeight: 600,
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                {lbl}
              </button>
            ))}
          </div>

          <Btn
            onClick={handleRunEvaluation}
            disabled={evaluating}
            style={{ height: 34, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            {evaluating ? 'Analyzing...' : '🛡️ Evaluate Quality Gate'}
          </Btn>

          {report && (report.decision === 'PASS' || report.decision === 'REVIEW') && !mergeResult && (
            <Btn
              variant="success"
              onClick={handleMergeToRepo}
              disabled={merging}
              style={{ height: 34, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              {merging ? 'Merging...' : '🚀 Merge to Main Repo'}
            </Btn>
          )}
        </div>
      </div>

      {/* Main IDE Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr 380px', gap: 14, flex: 1, minHeight: 0 }}>

        {/* 1. Left: File Explorer Panel */}
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Explorer Header */}
          <div style={{
            padding: '10px 12px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--surface-2)'
          }}>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              Dummy Repository
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                title="New File"
                onClick={handleCreateNewFile}
                style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: 14, padding: '2px 4px' }}
              >
                📄+
              </button>
              <button
                type="button"
                title="New Folder"
                onClick={handleCreateNewFolder}
                style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: 14, padding: '2px 4px' }}
              >
                📁+
              </button>
              <button
                type="button"
                title="Reset Repository"
                onClick={handleResetRepo}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12, padding: '2px 4px' }}
              >
                🔄
              </button>
            </div>
          </div>

          {/* Staged files quick filter */}
          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', fontSize: 11, color: 'var(--text-muted)' }}>
            <strong>Staged for PR ({Object.keys(stagedFiles).length} files):</strong>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
              {Object.keys(stagedFiles).map(f => (
                <span
                  key={f}
                  onClick={() => openFile(f)}
                  style={{
                    background: 'var(--surface-2)',
                    padding: '2px 6px',
                    borderRadius: 3,
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: 10,
                    cursor: 'pointer',
                    color: activeTab === f ? 'var(--info)' : 'var(--text)'
                  }}
                >
                  {f.split('/').pop()}
                </span>
              ))}
            </div>
          </div>

          {/* Tree View */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
            {loadingTree ? <Spinner /> : repoTree.map(item => renderTreeNode(item))}
          </div>

          <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--text-dim)' }}>
            Branch: <code>{branch}</code>
          </div>
        </div>

        {/* 2. Center: Code Editor Panel */}
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Tab Bar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            overflowX: 'auto',
            background: '#090d16',
            borderBottom: '1px solid var(--border)',
            minHeight: 38
          }}>
            {openTabs.length === 0 ? (
              <span style={{ fontSize: 12, color: 'var(--text-dim)', padding: '8px 16px' }}>
                No files open. Click a file in the explorer or click "+ New File".
              </span>
            ) : (
              openTabs.map(t => (
                <div
                  key={t}
                  onClick={() => setActiveTab(t)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 14px',
                    fontSize: 12,
                    fontFamily: 'JetBrains Mono, monospace',
                    cursor: 'pointer',
                    background: activeTab === t ? 'var(--surface)' : 'transparent',
                    color: activeTab === t ? 'var(--text)' : 'var(--text-muted)',
                    borderRight: '1px solid var(--border)',
                    borderTop: activeTab === t ? '2px solid var(--accent)' : '2px solid transparent',
                    userSelect: 'none'
                  }}
                >
                  <span>{t.split('/').pop()}</span>
                  <span
                    onClick={e => closeTab(t, e)}
                    style={{ fontSize: 14, color: 'var(--text-dim)', cursor: 'pointer' }}
                  >
                    ×
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Active File Bar */}
          {activeTab && (
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '6px 14px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--surface-2)',
              fontSize: 11,
              color: 'var(--text-muted)',
              fontFamily: 'JetBrains Mono, monospace'
            }}>
              <span>{activeTab}</span>
              <span>{lineCount} lines · Python</span>
            </div>
          )}

          {/* Editor Body */}
          <div style={{ flex: 1, display: 'flex', overflow: 'hidden', background: '#0b1120' }}>
            {activeTab ? (
              <>
                {/* Line numbers gutter */}
                <div style={{
                  padding: '12px 8px',
                  textAlign: 'right',
                  color: 'var(--text-dim)',
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 12,
                  userSelect: 'none',
                  background: '#070b14',
                  borderRight: '1px solid var(--border)',
                  minWidth: 40,
                  lineHeight: '20px'
                }}>
                  {Array.from({ length: lineCount }).map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>

                {/* Textarea Code Input */}
                <textarea
                  value={activeContent}
                  onChange={e => updateActiveFileContent(e.target.value)}
                  style={{
                    flex: 1,
                    height: '100%',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: 0,
                    padding: '12px 14px',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: 12.5,
                    color: '#f8fafc',
                    lineHeight: '20px',
                    resize: 'none',
                    outline: 'none',
                    whiteSpace: 'pre',
                    overflowWrap: 'normal',
                    overflowX: 'auto'
                  }}
                  placeholder="Type code here..."
                />
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', color: 'var(--text-dim)' }}>
                Select a file from the repository tree or load a preset scenario above.
              </div>
            )}
          </div>
        </div>

        {/* 3. Right: Quality Gate Results & Remediation Panel */}
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Panel Header */}
          <div style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface-2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              Governance Quality Gate
            </span>
            {report && <Badge decision={report.decision} />}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 14 }}>
            {/* Merge Success Alert */}
            {mergeResult && (
              <div style={{
                background: 'var(--pass-bg)',
                border: '1px solid var(--pass)',
                borderRadius: 6,
                padding: '12px 14px',
                marginBottom: 14
              }}>
                <div style={{ fontWeight: 700, color: 'var(--pass)', fontSize: 14 }}>
                  🎉 Merged to Main Repository!
                </div>
                <div style={{ fontSize: 12, marginTop: 4 }}>
                  Commit <code>{mergeResult.commit?.commit_hash}</code> created on branch <code>{mergeResult.commit?.branch}</code>.
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  Externalized memory updated with {mergeResult.indexed_functions} indexed functions.
                </div>
              </div>
            )}

            {/* Error during evaluation */}
            {evalError && (
              <div style={{
                background: 'var(--fail-bg)',
                border: '1px solid var(--fail)',
                borderRadius: 6,
                padding: '10px 12px',
                marginBottom: 14,
                color: 'var(--fail)',
                fontSize: 12
              }}>
                {evalError}
              </div>
            )}

            {!report && !evaluating && !mergeResult && (
              <div style={{ textAlign: 'center', padding: '40px 10px', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: 32, marginBottom: 10 }}>🛡️</div>
                <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Ready to Evaluate</div>
                <div style={{ fontSize: 12 }}>
                  Edit code in the IDE, then click <strong>"Evaluate Quality Gate"</strong> above to run AST code review, TDD enforcement, doc generation, and duplicate checks.
                </div>
              </div>
            )}

            {evaluating && (
              <div style={{ textAlign: 'center', padding: '40px 10px' }}>
                <Spinner />
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 12 }}>Running CI/CD Quality Pipeline...</div>
                <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>
                  Parsing AST → Checking Static Rules → Validating Coverage → Scanning Duplicates
                </div>
              </div>
            )}

            {report && (
              <div>
                {/* Gate Summary Card */}
                <div style={{
                  padding: '12px 14px',
                  borderRadius: 6,
                  marginBottom: 14,
                  background: report.decision === 'PASS' ? 'var(--pass-bg)' : report.decision === 'REVIEW' ? 'var(--review-bg)' : 'var(--fail-bg)',
                  border: `1px solid ${report.decision === 'PASS' ? 'var(--pass)' : report.decision === 'REVIEW' ? 'var(--review)' : 'var(--fail)'}`
                }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{report.summary}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Gate Decision: <strong>{report.decision}</strong>
                  </div>
                </div>

                {/* Metrics Pill Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                  <div style={{ background: 'var(--surface-2)', padding: '8px 10px', borderRadius: 4, textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--info)' }}>
                      {report.test_metrics.coverage_pct ?? 0}%
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Coverage (Min 80%)</div>
                  </div>
                  <div style={{ background: 'var(--surface-2)', padding: '8px 10px', borderRadius: 4, textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--pass)' }}>
                      {report.doc_metrics.doc_coverage_pct ?? 0}%
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Doc Coverage</div>
                  </div>
                </div>

                {/* Merge Action CTA */}
                {report.decision !== 'FAIL' && !mergeResult && (
                  <Btn
                    variant="success"
                    onClick={handleMergeToRepo}
                    disabled={merging}
                    style={{ width: '100%', marginBottom: 14, padding: '10px' }}
                  >
                    {merging ? 'Writing to Repository...' : '🚀 Merge Pull Request to Main'}
                  </Btn>
                )}

                {/* Findings List */}
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 8 }}>
                    Findings ({report.findings.length})
                  </div>
                  {report.findings.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--pass)' }}>
                      ✅ No defects, security flaws, or duplicate violations.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {report.findings.map((f, i) => (
                        <div
                          key={i}
                          style={{
                            background: 'var(--surface-2)',
                            borderLeft: `3px solid ${f.severity === 'ERROR' ? 'var(--fail)' : f.severity === 'WARNING' ? 'var(--review)' : 'var(--accent)'}`,
                            padding: '8px 10px',
                            borderRadius: '0 4px 4px 0',
                            fontSize: 12
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                            <span style={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-muted)' }}>
                              {f.file}{f.line ? `:${f.line}` : ''}
                            </span>
                            <Badge decision={f.severity} />
                          </div>
                          <div>{f.message}</div>
                          {f.suggestion && (
                            <div style={{ fontSize: 11, color: 'var(--info)', marginTop: 4 }}>
                              💡 {f.suggestion}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Generated Documentation with 1-Click Insert */}
                {report.generated_docs && report.generated_docs.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 8 }}>
                      Auto-Generated Docstrings ({report.generated_docs.length})
                    </div>
                    {report.generated_docs.map((d, i) => (
                      <div key={i} style={{ background: '#070b14', border: '1px solid var(--border)', borderRadius: 4, padding: 8, marginBottom: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <span style={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', color: 'var(--info)' }}>
                            {d.function}()
                          </span>
                          <button
                            type="button"
                            onClick={() => applyDocstringToActiveFile(d.drafted_docstring)}
                            style={{
                              background: 'var(--accent-bg)',
                              color: 'var(--accent)',
                              border: '1px solid var(--accent)',
                              borderRadius: 3,
                              fontSize: 10,
                              padding: '2px 6px',
                              cursor: 'pointer'
                            }}
                          >
                            + Insert Into Code
                          </button>
                        </div>
                        <pre style={{ margin: 0, fontSize: 10.5, fontFamily: 'JetBrains Mono, monospace', color: '#7dd3fc', whiteSpace: 'pre-wrap' }}>
                          {d.drafted_docstring}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}

                {/* Remediation Steps */}
                {report.remediation_steps && report.remediation_steps.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 8 }}>
                      Actionable Remediation Guidance
                    </div>
                    <ul style={{ paddingLeft: 18, fontSize: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {report.remediation_steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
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
