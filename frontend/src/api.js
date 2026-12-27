// The only place that knows where the backend lives
// A production build is served by the backend itself, so it uses relative URLs
const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://127.0.0.1:8000')

async function request(path, options) {
  let response
  try {
    response = await fetch(API_URL + path, options)
  } catch {
    throw new Error('Cannot reach the backend. Is it running?')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(typeof data?.detail === 'string' ? data.detail : `Request failed (${response.status})`)
  }
  return data
}

export async function loadDashboard() {
  const [overview, clients, instruments, timeline, alerts, summary] = await Promise.all(
    [
      '/analytics/overview',
      '/analytics/clients',
      '/analytics/instruments',
      '/analytics/pnl-timeline',
      '/risk/alerts',
      '/risk/summary',
    ].map((path) => request(path)),
  )
  return { overview, clients, instruments, timeline, alerts, summary }
}

export function uploadTrades(file) {
  const form = new FormData()
  form.append('file', file)
  return request('/upload-trades', { method: 'POST', body: form })
}

export function explainAlert({ alert_type, client_id, trade_id }) {
  return request('/risk/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alert_type, client_id, trade_id }),
  })
}
