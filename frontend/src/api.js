const BASE = '/api'
const OFFLINE = 'Cannot reach the CodeGuardian API. Make sure the backend is running on port 8000, then retry.'

// Single request helper: every call rejects on network failure or non-2xx,
// so pages can show an error state instead of spinning forever.
async function request(path, { method = 'GET', body } = {}) {
  let r
  try {
    r = await fetch(`${BASE}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined
    })
  } catch {
    throw new Error(OFFLINE)
  }
  let data = null
  try { data = await r.json() } catch { /* empty or non-JSON body */ }
  if (!r.ok) {
    // The Vite dev proxy answers 5xx with an empty body when the backend is down.
    if (data === null && r.status >= 500) throw new Error(OFFLINE)
    const detail = data?.detail
    throw new Error(typeof detail === 'string' ? detail : `Request failed (${r.status})`)
  }
  return data
}

export const healthCheck = () => request('/health')
export const getPolicy = () => request('/policy')
export const updatePolicy = policy => request('/policy', { method: 'POST', body: policy })
export const testGroq = (apiKey, model) => request('/test-groq', { method: 'POST', body: { api_key: apiKey, model } })
export const fetchGroqModels = apiKey => request('/groq-models', { method: 'POST', body: { api_key: apiKey } })
export const testGemini = apiKey => request('/test-gemini', { method: 'POST', body: { api_key: apiKey } })
export const getReports = () => request('/reports')
export const getContext = () => request('/context')
export const evaluatePR = payload => request('/evaluate', { method: 'POST', body: payload })

// Dummy Repository & Memory APIs
export const getRepoTree = () => request('/repo/tree')
export const getRepoFile = path => request(`/repo/file?path=${encodeURIComponent(path)}`)
export const createRepoFolder = path => request('/repo/folder', { method: 'POST', body: { path } })
export const mergePR = payload => request('/repo/merge', { method: 'POST', body: payload })
export const getRepoCommits = () => request('/repo/commits')
export const resetRepo = () => request('/repo/reset', { method: 'POST' })
