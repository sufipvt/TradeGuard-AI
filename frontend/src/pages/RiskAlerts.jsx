import { useState } from 'react'
import { explainAlert } from '../api.js'

const ICONS = { HIGH: '▲', MEDIUM: '◆', LOW: '●' }

function AlertCard({ alert }) {
  const [explanation, setExplanation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function explain() {
    setLoading(true)
    setError('')
    try {
      setExplanation((await explainAlert(alert)).explanation)
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  return (
    <article className={`card alert ${alert.severity}`}>
      <div className="alert-head">
        <span className="badge">
          {ICONS[alert.severity]} {alert.severity}
        </span>
        <h2>{alert.title}</h2>
      </div>
      <p className="note">
        Client {alert.client_id}
        {alert.trade_id && ` · Trade ${alert.trade_id}`}
      </p>
      <p>{alert.description}</p>
      <p>
        <strong>Reason:</strong> {alert.reason}
      </p>
      <button className="secondary" onClick={explain} disabled={loading}>
        {loading ? 'Explaining…' : 'Explain with AI'}
      </button>
      {explanation && <p className="explanation">{explanation}</p>}
      {error && <p className="message error">{error}</p>}
    </article>
  )
}

export default function RiskAlerts({ alerts, summary }) {
  const [severity, setSeverity] = useState('ALL')
  const shown = alerts.filter((alert) => severity === 'ALL' || alert.severity === severity)

  return (
    <>
      <p className="message info">
        These are rule-based indicators that need human review. They do not prove fraud or market manipulation.
      </p>
      <div className="filters">
        {['ALL', 'HIGH', 'MEDIUM', 'LOW'].map((level) => (
          <button
            key={level}
            className={level === severity ? '' : 'secondary'}
            aria-pressed={level === severity}
            onClick={() => setSeverity(level)}
          >
            {level} ({level === 'ALL' ? summary.total_alerts : summary.by_severity[level] || 0})
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="card">No alerts to show.</p>}
      {shown.map((alert) => (
        <AlertCard key={`${alert.alert_type}-${alert.client_id}-${alert.trade_id}`} alert={alert} />
      ))}
    </>
  )
}
