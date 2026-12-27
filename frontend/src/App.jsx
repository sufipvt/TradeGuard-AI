import { useEffect, useState } from 'react'
import { loadDashboard } from './api.js'
import Analytics from './pages/Analytics.jsx'
import Dashboard from './pages/Dashboard.jsx'
import RiskAlerts from './pages/RiskAlerts.jsx'
import Upload from './pages/Upload.jsx'

const PAGES = ['Dashboard', 'Trade Analytics', 'Risk Alerts', 'Data Upload']

export default function App() {
  const [page, setPage] = useState('Dashboard')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function refresh() {
    setLoading(true)
    try {
      setData(await loadDashboard())
      setError('')
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  useEffect(() => {
    refresh()
  }, [])

  function renderPage() {
    // Upload stays usable even if loading the data failed
    if (page === 'Data Upload') return <Upload onUploaded={refresh} />
    if (!data) return null

    if (data.overview.total_trades === 0) {
      return (
        <div className="card empty">
          <h2>No trades yet</h2>
          <p>Upload a CSV of trade records to see analytics and risk indicators.</p>
          <button onClick={() => setPage('Data Upload')}>Upload CSV</button>
        </div>
      )
    }

    if (page === 'Trade Analytics') return <Analytics data={data} />
    if (page === 'Risk Alerts') return <RiskAlerts alerts={data.alerts} summary={data.summary} />
    return <Dashboard data={data} />
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">
          TradeGuard <span>AI</span>
        </div>
        <nav>
          {PAGES.map((name) => (
            <button
              key={name}
              className={name === page ? 'active' : ''}
              aria-current={name === page ? 'page' : undefined}
              onClick={() => setPage(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <p className="disclaimer">Demo on synthetic data. Not financial advice or a compliance tool.</p>
      </aside>

      <main>
        <header>
          <h1>{page}</h1>
          <button className="secondary" onClick={refresh} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </header>
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        {renderPage()}
      </main>
    </div>
  )
}
