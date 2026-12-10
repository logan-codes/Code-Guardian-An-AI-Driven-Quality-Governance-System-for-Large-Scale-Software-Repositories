import { useEffect, useState } from 'react'
import { getPolicy, updatePolicy, testGroq, fetchGroqModels, testGemini } from '../api'
import { Card, PageTitle, Btn, ErrorState, Alert, PageSkeleton } from '../components/ui'
import { useToast } from '../components/Toast'
import Icon from '../components/icons'

function ToggleRow({ label, desc, value, onChange }) {
  return (
    <div className="setting-row">
      <div>
        <div className="setting-label">{label}</div>
        <div className="setting-desc">{desc}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        className={`switch${value ? ' on' : ''}`}
        onClick={() => onChange(!value)}
      />
    </div>
  )
}

function SliderRow({ label, desc, value, onChange, min, max, step = 1, format }) {
  const fill = ((value - min) / (max - min)) * 100
  return (
    <div className="setting-row" style={{ display: 'block' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 14 }}>
        <div>
          <div className="setting-label">{label}</div>
          <div className="setting-desc">{desc}</div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 22, letterSpacing: '-0.02em', color: 'var(--accent-text)', minWidth: 64, textAlign: 'right' }}>
          {format ? format(value) : value}
        </div>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        aria-label={label}
        style={{ '--fill': `${fill}%` }}
      />
      <div className="row dim" style={{ justifyContent: 'space-between', fontSize: 11, marginTop: 6 }}>
        <span>{format ? format(min) : min}</span>
        <span>{format ? format(max) : max}</span>
      </div>
    </div>
  )
}

function KeyField({ label, placeholder, value, onChange, show, onToggleShow, hint }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <label className="field-label">{label}</label>
        <Btn variant="link" size="sm" icon={show ? 'lock' : 'eye'} onClick={onToggleShow}>
          {show ? 'Hide key' : 'Show key'}
        </Btn>
      </div>
      <div className="input-icon">
        <Icon name="key" size={16} />
        <input
          type={show ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          style={{ fontFamily: 'var(--mono)', fontSize: 13 }}
          aria-label={label}
        />
      </div>
      <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>{hint}</div>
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
  const [loadError, setLoadError] = useState(null)
  const [saveError, setSaveError] = useState(null)
  const [dirty, setDirty] = useState(false)
  const toast = useToast()

  useEffect(loadPolicy, [])

  function loadPolicy() {
    setLoadError(null)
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
    }).catch(e => setLoadError(e.message))
  }

  function set(key) {
    return val => {
      setPolicy(p => ({ ...p, [key]: val }))
      setDirty(true)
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
    setSaveError(null)
    try {
      await updatePolicy(policy)
      setDirty(false)
      toast.success('Policy & settings saved. They apply to the next evaluation.')
    } catch (e) {
      setSaveError(e.message)
      toast.error(e.message, { title: 'Could not save policy' })
    } finally {
      setSaving(false)
    }
  }

  function handleResetThresholds() {
    // Resets governance thresholds only; API keys and model choice are kept.
    setPolicy(p => ({
      ...p,
      min_coverage_pct: 80,
      enforce_tdd: true,
      require_docstrings: true,
      block_on_security_issues: true,
      duplicate_similarity_threshold: 0.70
    }))
    setDirty(true)
    toast.info('Thresholds reset to defaults. Click Save to apply.')
  }

  if (loadError) return <ErrorState message={loadError} onRetry={loadPolicy} />
  if (!policy) return <PageSkeleton stats={0} rows={8} />

  const hasGroq = Boolean(policy.groq_api_key && policy.groq_api_key.trim())
  const hasGemini = Boolean(policy.gemini_api_key && policy.gemini_api_key.trim())

  const summary = [
    {
      label: 'AI provider',
      value: hasGroq ? 'Groq LPU' : hasGemini ? 'Google Gemini' : 'Heuristic',
      chip: (hasGroq || hasGemini) ? 'chip-on' : 'chip-warn'
    },
    { label: 'Active model', value: hasGroq ? (policy.groq_model || 'llama-3.1-8b-instant') : hasGemini ? 'Gemini Flash (latest)' : 'Offline' },
    { label: 'Min coverage', value: `${policy.min_coverage_pct}%` },
    { label: 'TDD enforcement', value: policy.enforce_tdd ? 'Enabled' : 'Off', chip: policy.enforce_tdd ? 'chip-on' : '' },
    { label: 'Require docstrings', value: policy.require_docstrings ? 'Enabled' : 'Off', chip: policy.require_docstrings ? 'chip-on' : '' },
    { label: 'Security block', value: policy.block_on_security_issues ? 'Enabled' : 'Off', chip: policy.block_on_security_issues ? 'chip-danger' : '' },
    { label: 'Dup. threshold', value: `${Math.round(policy.duplicate_similarity_threshold * 100)}%` },
  ]

  return (
    <div>
      <PageTitle sub="Configure quality governance policies and live Groq / Gemini AI engine integration for automated merge gates.">
        Policy & Settings
      </PageTitle>

      <div className="grid-main">
        <div className="stack" style={{ gap: 20 }}>

          {/* Groq */}
          <Card
            accent
            title="Groq AI engine"
            icon="zap"
            sub="LPU inference for code review, docstring generation and remediation suggestions."
            action={<span className={`chip ${hasGroq ? 'chip-on' : 'chip-warn'}`}>{hasGroq ? 'Live LLM configured' : 'Offline heuristic mode'}</span>}
          >
            <KeyField
              label="Groq API key"
              placeholder="gsk_..."
              value={policy.groq_api_key || ''}
              onChange={set('groq_api_key')}
              show={showGroqKey}
              onToggleShow={() => setShowGroqKey(!showGroqKey)}
              hint={<>Free key at <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-text)', textDecoration: 'underline' }}>console.groq.com/keys</a>.</>}
            />

            <div style={{ marginBottom: 16 }}>
              <div className="row wrap" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <label className="field-label">Groq model ID</label>
                <div className="row" style={{ gap: 4 }}>
                  <Btn variant="link" size="sm" icon="refresh" loading={fetchingModels}
                    onClick={handleFetchAvailableModels} disabled={!policy.groq_api_key}>
                    {fetchingModels ? 'Checking…' : 'Discover models'}
                  </Btn>
                  <Btn variant="link" size="sm" onClick={() => setCustomModel(!customModel)}>
                    {customModel ? 'Use dropdown' : 'Type custom ID'}
                  </Btn>
                </div>
              </div>

              {customModel ? (
                <input
                  type="text"
                  placeholder="e.g. llama-3.1-8b-instant, openai/gpt-oss-20b..."
                  value={policy.groq_model || ''}
                  onChange={e => set('groq_model')(e.target.value)}
                  style={{ fontFamily: 'var(--mono)', fontSize: 13 }}
                  aria-label="Groq model ID"
                />
              ) : (
                <select
                  value={policy.groq_model || 'llama-3.1-8b-instant'}
                  onChange={e => set('groq_model')(e.target.value)}
                  aria-label="Groq model"
                >
                  {availableModels.map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              )}

              {discoveredModels.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div className="dim" style={{ fontSize: 11.5, marginBottom: 6 }}>Discovered models (click to choose):</div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {discoveredModels.map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => { set('groq_model')(m); setCustomModel(false) }}
                        className={`chip mono ${policy.groq_model === m ? 'chip-accent' : ''}`}
                        style={{ cursor: 'pointer' }}
                      >
                        {policy.groq_model === m && <Icon name="check" size={12} />}
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="stack" style={{ gap: 10 }}>
              <div>
                <Btn variant="ghost" icon="plug" loading={testingGroq} onClick={handleTestGroq} disabled={!policy.groq_api_key}>
                  {testingGroq ? 'Testing Groq…' : 'Test Groq connection'}
                </Btn>
              </div>
              {groqStatus && <Alert tone={groqStatus.ok ? 'pass' : 'fail'}>{groqStatus.message}</Alert>}
            </div>
          </Card>

          {/* Gemini */}
          <Card
            title="Google Gemini (fallback)"
            icon="sparkles"
            sub="Free-tier backup provider if Groq is model-restricted or rate-limited. Uses the latest Gemini Flash model."
            action={<span className={`chip ${hasGemini ? 'chip-on' : ''}`}>{hasGemini ? 'Configured' : 'Optional'}</span>}
          >
            <KeyField
              label="Gemini API key"
              placeholder="AIzaSy..."
              value={policy.gemini_api_key || ''}
              onChange={set('gemini_api_key')}
              show={showGeminiKey}
              onToggleShow={() => setShowGeminiKey(!showGeminiKey)}
              hint={<>Instant free key at <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-text)', textDecoration: 'underline' }}>aistudio.google.com/app/apikey</a>.</>}
            />
            <div className="stack" style={{ gap: 10 }}>
              <div>
                <Btn variant="ghost" icon="plug" loading={testingGemini} onClick={handleTestGemini} disabled={!policy.gemini_api_key}>
                  {testingGemini ? 'Testing Gemini…' : 'Test Gemini connection'}
                </Btn>
              </div>
              {geminiStatus && <Alert tone={geminiStatus.ok ? 'pass' : 'fail'}>{geminiStatus.message}</Alert>}
            </div>
          </Card>

          <Card title="Test & coverage policy" icon="testTube" sub="Thresholds for test-driven development and coverage requirements.">
            <SliderRow
              label="Minimum test coverage"
              desc="PRs with coverage below this threshold are blocked from merging."
              value={policy.min_coverage_pct}
              onChange={set('min_coverage_pct')}
              min={0} max={100} step={5}
              format={v => `${v}%`}
            />
            <ToggleRow
              label="Enforce TDD pattern"
              desc="Require that commit history shows a test-first commit before feature implementation."
              value={policy.enforce_tdd}
              onChange={set('enforce_tdd')}
            />
          </Card>

          <Card title="Documentation policy" icon="fileText" sub="How docstring and API documentation requirements are enforced.">
            <ToggleRow
              label="Require docstrings"
              desc="Flag functions missing docstrings. Auto-generated drafts are always provided by AI."
              value={policy.require_docstrings}
              onChange={set('require_docstrings')}
            />
          </Card>

          <Card title="Security policy" icon="lock" sub="Behaviour for security-critical findings from the AI Code Review Engine.">
            <ToggleRow
              label="Block merge on security issues"
              desc="Treat security violations (eval, exec, hardcoded secrets) as FAIL-level errors that block merging."
              value={policy.block_on_security_issues}
              onChange={set('block_on_security_issues')}
            />
          </Card>

          <Card title="Duplicate & reuse detection" icon="layers" sub="Sensitivity of the AST-based similarity detection engine.">
            <SliderRow
              label="Duplicate similarity threshold"
              desc="Functions with structural similarity above this percentage are flagged as redundant reimplementations."
              value={policy.duplicate_similarity_threshold}
              onChange={set('duplicate_similarity_threshold')}
              min={0.5} max={1.0} step={0.05}
              format={v => `${Math.round(v * 100)}%`}
            />
          </Card>
        </div>

        {/* Summary sidebar (sticky on wide screens) */}
        <div className="stack" style={{ position: 'sticky', top: 0 }}>
          <Card title="Active configuration" icon="sliders">
            {summary.map(item => (
              <div key={item.label} className="kv-row">
                <span>{item.label}</span>
                {item.chip !== undefined
                  ? <span className={`chip ${item.chip}`}>{item.value}</span>
                  : <span style={{ maxWidth: 150 }} className="truncate" title={item.value}>{item.value}</span>}
              </div>
            ))}
          </Card>

          <Alert tone="info">
            Changes apply to the next evaluation after you click <strong>Save</strong>. Code review and documentation use whichever live AI provider is configured.
          </Alert>

          {dirty && !saving && <Alert tone="review">You have unsaved changes.</Alert>}
          {saveError && <Alert tone="fail">Could not save: {saveError}</Alert>}

          <Btn size="lg" icon="save" loading={saving} onClick={handleSave} className="btn-block">
            {saving ? 'Saving…' : 'Save policy & settings'}
          </Btn>
          <Btn variant="ghost" icon="refresh" onClick={handleResetThresholds} className="btn-block">
            Reset policy thresholds
          </Btn>
        </div>
      </div>
    </div>
  )
}
