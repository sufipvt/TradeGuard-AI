import { useState } from 'react'
import { uploadTrades } from '../api.js'

export default function Upload({ onUploaded }) {
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)
    try {
      setResult(await uploadTrades(file))
      onUploaded()
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }

  return (
    <>
      <form className="card" onSubmit={handleSubmit}>
        <h2>Upload trade records</h2>
        <p className="note">
          CSV columns: trade_id, client_id, instrument, side, quantity, entry_price, exit_price, realised_pnl,
          opened_at, closed_at
        </p>
        <input type="file" accept=".csv" aria-label="CSV file" onChange={(e) => setFile(e.target.files[0])} />
        <button disabled={!file || loading}>{loading ? 'Uploading…' : 'Upload'}</button>
      </form>

      {error && (
        <p className="message error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <section className="card" role="status">
          <p className={`message ${result.successful_records ? 'success' : 'error'}`}>
            {result.successful_records ? 'Upload processed.' : 'No records were saved.'}
          </p>
          <p>
            Total records: <strong>{result.total_records}</strong> · Successful:{' '}
            <strong>{result.successful_records}</strong> · Rejected: <strong>{result.rejected_records}</strong>
          </p>
          {result.rejected_details.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Record</th>
                    <th>Rejection reason</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rejected_details.map((item, index) => (
                    <tr key={index}>
                      <td>{item.row ? `Row ${item.row}` : item.trade_id}</td>
                      <td>{item.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  )
}
