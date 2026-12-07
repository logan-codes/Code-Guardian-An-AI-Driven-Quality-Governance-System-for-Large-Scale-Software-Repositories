const BASE = '/api'

export async function healthCheck() {
  const r = await fetch(`${BASE}/health`)
  return r.json()
}

export async function getPolicy() {
  const r = await fetch(`${BASE}/policy`)
  return r.json()
}

export async function updatePolicy(policy) {
  const r = await fetch(`${BASE}/policy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(policy)
  })
  return r.json()
}

export async function testGroq(apiKey, model) {
  const r = await fetch(`${BASE}/test-groq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey, model })
  })
  return r.json()
}

export async function fetchGroqModels(apiKey) {
  const r = await fetch(`${BASE}/groq-models`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey })
  })
  return r.json()
}

export async function testGemini(apiKey) {
  const r = await fetch(`${BASE}/test-gemini`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey })
  })
  return r.json()
}

export async function getReports() {
  const r = await fetch(`${BASE}/reports`)
  return r.json()
}

export async function getContext() {
  const r = await fetch(`${BASE}/context`)
  return r.json()
}

export async function evaluatePR(payload) {
  const r = await fetch(`${BASE}/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  if (!r.ok) {
    const err = await r.json()
    throw new Error(err.detail || 'Evaluation failed')
  }
  return r.json()
}

// Dummy Repository & Memory APIs
export async function getRepoTree() {
  const r = await fetch(`${BASE}/repo/tree`)
  return r.json()
}

export async function getRepoFile(path) {
  const r = await fetch(`${BASE}/repo/file?path=${encodeURIComponent(path)}`)
  if (!r.ok) throw new Error('File not found')
  return r.json()
}

export async function saveRepoFile(path, content) {
  const r = await fetch(`${BASE}/repo/file`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, content })
  })
  return r.json()
}

export async function createRepoFolder(path) {
  const r = await fetch(`${BASE}/repo/folder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path })
  })
  return r.json()
}

export async function deleteRepoItem(path) {
  const r = await fetch(`${BASE}/repo/item`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path })
  })
  return r.json()
}

export async function mergePR(payload) {
  const r = await fetch(`${BASE}/repo/merge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  if (!r.ok) {
    const err = await r.json()
    throw new Error(err.detail || 'Merge failed')
  }
  return r.json()
}

export async function getRepoCommits() {
  const r = await fetch(`${BASE}/repo/commits`)
  return r.json()
}

export async function resetRepo() {
  const r = await fetch(`${BASE}/repo/reset`, {
    method: 'POST'
  })
  return r.json()
}
