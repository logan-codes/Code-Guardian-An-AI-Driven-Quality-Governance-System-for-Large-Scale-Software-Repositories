import { useEffect, useState } from 'react'
import { getPolicy, updatePolicy, testGroq, fetchGroqModels, testGemini } from '../api'
import { Card, PageTitle, Spinner, Btn, Tag } from '../components/ui'

function ToggleRow({ label, desc, value, onChange }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '16px 0', borderBottom: '1px solid var(--border)'
    }}>
      <div>
        <div style={{ fontWeight: 500, fontSize: 14 }}>{label}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>
      </div>
      <div
        onClick={() => onChange(!value)}
        style={{
          width: 44, height: 24, borderRadius: 12, cursor: 'pointer',
          background: value ? 'var(--accent)' : 'var(--border)',
          position: 'relative', flexShrink: 0,
          transition: 'background 0.2s'
        }}
      >
        <div style={{
          width: 18, height: 18, borderRadius: '50%', background: '#fff',
          position: 'absolute', top: 3,
          left: value ? 23 : 3,
          transition: 'left 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)'
        }} />
      </div>
    </div>
  )
}

function SliderRow({ label, desc, value, onChange, min, max, step = 1, format }) {
  return (
    <div style={{ padding: '16px 0', borderBottom: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div>
          <div style={{ fontWeight: 500, fontSize: 14 }}>{label}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--info)', minWidth: 60, textAlign: 'right' }}>
          {format ? format(value) : value}
        </div>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{
          width: '100%', accentColor: 'var(--accent)',
          background: 'transparent', height: 4, cursor: 'pointer'
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-dim)', marginTop: 4 }}>
        <span>{format ? format(min) : min}</span>
        <span>{format ? format(max) : max}</span>
      </div>
    </div>
  )
}

const DEFAULT_GROQ_MODELS = [
  { id: 'llama-3.1-8b-instant', label: 'llama-3.1-8b-instant' },
  { id: 'llama-3.3-70b-versatile', label: 'llama-3.3-70b-versatile' },
  { id: 'openai/gpt-oss-20b', label: 'openai/gpt-oss-20b' },
  { id: 'openai/gpt-oss-120b', label: 'openai/gpt-oss-120b' },
]

export default function PolicySettings() {
  const [policy, setPolicy] = useState(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showGroqKey, setShowGroqKey] = useState(false)
  const [showGeminiKey, setShowGeminiKey] = useState(false)
  const [testingGroq, setTestingGroq] = useState(false)
  const [testingGemini, setTestingGemini] = useState(false)
  const [fetchingModels, setFetchingModels] = useState(false)
  const [groqStatus, setGroqStatus] = useState(null)
  const [geminiStatus, setGeminiStatus] = useState(null)
  const [customModel, setCustomModel] = useState(false)
  const [availableModels, setAvailableModels] = useState(DEFAULT_GROQ_MODELS)
  const [discoveredModels, setDiscoveredModels] = useState([])

  useEffect(() => {
    getPolicy().then(p => {
      const activeModel = p.groq_model || 'llama-3.1-8b-instant'
      setPolicy({
        ...p,
        groq_api_key: p.groq_api_key || '',
        groq_model: activeModel,
        gemini_api_key: p.gemini_api_key || ''
      })
      if (!DEFAULT_GROQ_MODELS.some(m => m.id === activeModel)) {
        setCustomModel(true)
      }
    })
  }, [])

  function set(key) {
    return val => {
      setPolicy(p => ({ ...p, [key]: val }))
      setSaved(false)
      if (key === 'groq_api_key' || key === 'groq_model') setGroqStatus(null)
      if (key === 'gemini_api_key') setGeminiStatus(null)
    }
  }

  async function handleFetchAvailableModels() {
    if (!policy.groq_api_key) {
      setGroqStatus({ ok: false, message: 'Please enter a Groq API Key first.' })
      return
    }
    setFetchingModels(true)
    setGroqStatus(null)
    try {
      const res = await fetchGroqModels(policy.groq_api_key)
      if (res.ok && res.models && res.models.length > 0) {
        const mapped = res.models.map(m => ({ id: m, label: m }))
        setAvailableModels(mapped)
        setDiscoveredModels(res.models)
        if (!res.models.includes(policy.groq_model)) {
          set('groq_model')(res.models[0])
        }
        setGroqStatus({
          ok: true,
          message: `Success! Discovered ${res.models.length} active models accessible with your API key.`
        })
      } else {
        setGroqStatus({
          ok: false,
          message: res.message || 'Could not fetch models from your key. Please check your Groq API key permissions.'
        })
      }
    } catch (err) {
      setGroqStatus({ ok: false, message: err.message })
    } finally {
      setFetchingModels(false)
    }
  }

  async function handleTestGroq() {
    if (!policy.groq_api_key) {
      setGroqStatus({ ok: false, message: 'Please enter a Groq API Key first.' })
      return
    }
    setTestingGroq(true)
    setGroqStatus(null)
    try {
      const res = await testGroq(policy.groq_api_key, policy.groq_model)
      setGroqStatus(res)
    } catch (err) {
      setGroqStatus({ ok: false, message: err.message })
    } finally {
      setTestingGroq(false)
    }
  }

  async function handleTestGemini() {
    if (!policy.gemini_api_key) {
      setGeminiStatus({ ok: false, message: 'Please enter a Google Gemini API Key first.' })
      return
    }
    setTestingGemini(true)
    setGeminiStatus(null)
    try {
      const res = await testGemini(policy.gemini_api_key)
      setGeminiStatus(res)
    } catch (err) {
      setGeminiStatus({ ok: false, message: err.message })
    } finally {
      setTestingGemini(false)
    }
  }

  async function handleSave() {
    setSaving(true)
    await updatePolicy(policy)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  if (!policy) return <Spinner />

  const hasGroq = Boolean(policy.groq_api_key && policy.groq_api_key.trim())
  const hasGemini = Boolean(policy.gemini_api_key && policy.gemini_api_key.trim())

  return (
    <div>
      <PageTitle sub="Configure quality governance policies and live Groq / Gemini AI engine integration for automated merge gates.">
        Policy & Settings
      </PageTitle>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* AI & Groq API Configuration */}
          <Card style={{ borderColor: 'rgba(59,130,246,0.4)', background: 'linear-gradient(180deg, rgba(30,41,59,1) 0%, rgba(15,23,42,1) 100%)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div style={{ fontWeight: 700, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>⚡ Groq AI Engine (LPU Inference)</span>
              </div>
              <Tag color={hasGroq ? 'var(--pass)' : 'var(--review)'}>
                {hasGroq ? 'Live LLM Configured' : 'Offline Heuristic Mode'}
              </Tag>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              Enter your <strong>Groq API Key</strong> to run automated code reviews, docstring generation, and remediation suggestions.
            </div>

            {/* Groq API Key input */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
                  Groq API Key
                </label>
                <button
                  type="button"
                  onClick={() => setShowGroqKey(!showGroqKey)}
                  style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 11, cursor: 'pointer', fontWeight: 500 }}
                >
                  {showGroqKey ? 'Hide Key' : 'Show Key'}
                </button>
              </div>
              <input
                type={showGroqKey ? 'text' : 'password'}
                placeholder="gsk_..."
                value={policy.groq_api_key || ''}
                onChange={e => set('groq_api_key')(e.target.value)}
                style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13 }}
              />
              <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>
                Free key at <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>console.groq.com/keys</a>.
              </div>
            </div>

            {/* Groq Model Selector */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
                  Groq Model ID
                </label>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    type="button"
                    onClick={handleFetchAvailableModels}
                    disabled={fetchingModels || !policy.groq_api_key}
                    style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}
                  >
                    {fetchingModels ? 'Checking...' : '🔄 Discover Models From My Key'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomModel(!customModel)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer' }}
                  >
                    {customModel ? 'Use Dropdown' : 'Type Custom ID'}
                  </button>
                </div>
              </div>

              {customModel ? (
                <input
                  type="text"
                  placeholder="e.g. llama-3.1-8b-instant, openai/gpt-oss-20b..."
                  value={policy.groq_model || ''}
                  onChange={e => set('groq_model')(e.target.value)}
                  style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13 }}
                />
              ) : (
                <select
                  value={policy.groq_model || 'llama-3.1-8b-instant'}
                  onChange={e => set('groq_model')(e.target.value)}
                  style={{ cursor: 'pointer' }}
                >
                  {availableModels.map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              )}

              {/* Discovered models clickable pills */}
              {discoveredModels.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Discovered Accessible Models (click to choose):
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {discoveredModels.map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => { set('groq_model')(m); setCustomModel(false); }}
                        style={{
                          fontSize: 11,
                          padding: '3px 8px',
                          borderRadius: 4,
                          cursor: 'pointer',
                          fontFamily: 'JetBrains Mono, monospace',
                          background: policy.groq_model === m ? 'var(--accent)' : 'var(--surface-2)',
                          color: policy.groq_model === m ? '#fff' : 'var(--text-muted)',
                          border: '1px solid var(--border)'
                        }}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Test Connection Button & Output */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <Btn
                variant="ghost"
                onClick={handleTestGroq}
                disabled={testingGroq || !policy.groq_api_key}
                style={{ padding: '8px 16px', fontSize: 12 }}
              >
                {testingGroq ? 'Testing Groq...' : '🔌 Test Groq Connection'}
              </Btn>

              {groqStatus && (
                <div style={{
                  fontSize: 12,
                  padding: '8px 12px',
                  borderRadius: 6,
                  maxWidth: '100%',
                  wordBreak: 'break-word',
                  background: groqStatus.ok ? 'var(--pass-bg)' : 'var(--fail-bg)',
                  color: groqStatus.ok ? 'var(--pass)' : 'var(--fail)',
                  border: `1px solid ${groqStatus.ok ? 'var(--pass)' : 'var(--fail)'}`
                }}>
                  {groqStatus.ok ? '✅ ' : '❌ '} {groqStatus.message}
                </div>
              )}
            </div>
          </Card>

          {/* Alternative Provider: Google Gemini API */}
          <Card style={{ borderColor: 'rgba(16,185,129,0.3)', background: 'var(--surface)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div style={{ fontWeight: 700, fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>✨ Alternative: Google Gemini API (Free Tier)</span>
              </div>
              <Tag color={hasGemini ? 'var(--pass)' : 'var(--text-muted)'}>
                {hasGemini ? 'Configured' : 'Optional Backup'}
              </Tag>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 14 }}>
              If your Groq key is model-restricted or hitting rate limits, you can provide a free <strong>Google Gemini API Key</strong> (Gemini 1.5 Flash). Gemini provides high free limits (15 RPM / 1M TPM) with zero model restrictions.
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
                  Gemini API Key
                </label>
                <button
                  type="button"
                  onClick={() => setShowGeminiKey(!showGeminiKey)}
                  style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 11, cursor: 'pointer', fontWeight: 500 }}
                >
                  {showGeminiKey ? 'Hide Key' : 'Show Key'}
                </button>
              </div>
              <input
                type={showGeminiKey ? 'text' : 'password'}
                placeholder="AIzaSy..."
                value={policy.gemini_api_key || ''}
                onChange={e => set('gemini_api_key')(e.target.value)}
                style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13 }}
              />
              <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>
                Instant free key at <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>aistudio.google.com/app/apikey</a>.
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <Btn
                variant="ghost"
                onClick={handleTestGemini}
                disabled={testingGemini || !policy.gemini_api_key}
                style={{ padding: '8px 16px', fontSize: 12 }}
              >
                {testingGemini ? 'Testing Gemini...' : '🔌 Test Gemini Connection'}
              </Btn>

              {geminiStatus && (
                <div style={{
                  fontSize: 12,
                  padding: '8px 12px',
                  borderRadius: 6,
                  maxWidth: '100%',
                  wordBreak: 'break-word',
                  background: geminiStatus.ok ? 'var(--pass-bg)' : 'var(--fail-bg)',
                  color: geminiStatus.ok ? 'var(--pass)' : 'var(--fail)',
                  border: `1px solid ${geminiStatus.ok ? 'var(--pass)' : 'var(--fail)'}`
                }}>
                  {geminiStatus.ok ? '✅ ' : '❌ '} {geminiStatus.message}
                </div>
              )}
            </div>
          </Card>

          {/* Test & Coverage Policy */}
          <Card>
            <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 15 }}>Test & Coverage Policy</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
              Configure thresholds for test-driven development and coverage requirements.
            </div>
            <SliderRow
              label="Minimum Test Coverage"
              desc="PRs with coverage below this threshold are blocked from merging."
              value={policy.min_coverage_pct}
              onChange={set('min_coverage_pct')}
              min={0} max={100} step={5}
              format={v => `${v}%`}
            />
            <ToggleRow
              label="Enforce TDD Pattern"
              desc="Require that commit history shows a test-first commit before feature implementation."
              value={policy.enforce_tdd}
              onChange={set('enforce_tdd')}
            />
          </Card>

          {/* Documentation Policy */}
          <Card>
            <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 15 }}>Documentation Policy</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
              Control how docstring and API documentation requirements are enforced.
            </div>
            <ToggleRow
              label="Require Docstrings"
              desc="Flag functions missing docstrings. Auto-generated drafts are always provided by AI."
              value={policy.require_docstrings}
              onChange={set('require_docstrings')}
            />
          </Card>

          {/* Security Policy */}
          <Card>
            <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 15 }}>Security Policy</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
              Manage behavior for security-critical findings from the AI Code Review Engine.
            </div>
            <ToggleRow
              label="Block Merge on Security Issues"
              desc="Treat security violations (eval, exec, hardcoded secrets) as FAIL-level errors that block merging."
              value={policy.block_on_security_issues}
              onChange={set('block_on_security_issues')}
            />
          </Card>

          {/* Duplicate & Reuse Detection */}
          <Card>
            <div style={{ fontWeight: 600, marginBottom: 4, fontSize: 15 }}>Duplicate & Reuse Detection</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
              Configure sensitivity of the AST-based similarity detection engine.
            </div>
            <SliderRow
              label="Duplicate Similarity Threshold"
              desc="Functions with structural similarity above this percentage are flagged as redundant reimplementations."
              value={policy.duplicate_similarity_threshold}
              onChange={set('duplicate_similarity_threshold')}
              min={0.5} max={1.0} step={0.05}
              format={v => `${Math.round(v * 100)}%`}
            />
          </Card>
        </div>

        {/* Summary sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <div style={{ fontWeight: 600, marginBottom: 14 }}>Active Configuration Summary</div>
            {[
              {
                label: 'AI Provider',
                value: hasGroq ? 'Groq LPU' : hasGemini ? 'Google Gemini' : 'Heuristic',
                color: (hasGroq || hasGemini) ? 'var(--pass)' : 'var(--review)'
              },
              { label: 'Active Model', value: hasGroq ? (policy.groq_model || 'llama-3.1-8b-instant') : hasGemini ? 'gemini-1.5-flash' : 'Offline', color: 'var(--info)' },
              { label: 'Min Coverage', value: `${policy.min_coverage_pct}%`, color: 'var(--info)' },
              { label: 'TDD Enforcement', value: policy.enforce_tdd ? 'Enabled' : 'Off', color: policy.enforce_tdd ? 'var(--pass)' : 'var(--text-muted)' },
              { label: 'Require Docstrings', value: policy.require_docstrings ? 'Enabled' : 'Off', color: policy.require_docstrings ? 'var(--pass)' : 'var(--text-muted)' },
              { label: 'Security Block', value: policy.block_on_security_issues ? 'Enabled' : 'Off', color: policy.block_on_security_issues ? 'var(--fail)' : 'var(--text-muted)' },
              { label: 'Dup. Threshold', value: `${Math.round(policy.duplicate_similarity_threshold * 100)}%`, color: 'var(--review)' },
            ].map(item => (
              <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>{item.label}</span>
                <span style={{ fontWeight: 700, color: item.color, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {item.value}
                </span>
              </div>
            ))}
          </Card>

          <Card style={{ background: 'var(--accent-bg)', borderColor: 'rgba(59,130,246,0.3)' }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Settings take effect immediately. Code Review and Documentation generation will use whichever live AI provider is configured above.
            </div>
          </Card>

          {saved && (
            <div style={{ background: 'var(--pass-bg)', border: '1px solid var(--pass)', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: 'var(--pass)', fontWeight: 500 }}>
              ✅ Policy & Settings saved successfully.
            </div>
          )}

          <Btn onClick={handleSave} disabled={saving} style={{ width: '100%', padding: 12, fontSize: 14 }}>
            {saving ? 'Saving...' : 'Save Policy & Settings'}
          </Btn>

          <Btn
            variant="ghost"
            onClick={() => {
              setPolicy({
                min_coverage_pct: 80,
                enforce_tdd: true,
                require_docstrings: true,
                block_on_security_issues: true,
                duplicate_similarity_threshold: 0.70,
                groq_api_key: '',
                groq_model: 'llama-3.1-8b-instant',
                gemini_api_key: ''
              });
              setSaved(false);
              setGroqStatus(null);
              setGeminiStatus(null);
            }}
            style={{ width: '100%' }}
          >
            Reset to Defaults
          </Btn>
        </div>
      </div>
    </div>
  )
}
