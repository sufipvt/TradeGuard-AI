import { number, pnl } from '../format.js'

function PerformanceTable({ title, rows, nameKey, nameLabel }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{nameLabel}</th>
              <th>Trades</th>
              <th>Volume</th>
              <th>Realised P/L</th>
              <th>Won</th>
              <th>Lost</th>
              <th>Win rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[nameKey]}>
                <td>{row[nameKey]}</td>
                <td>{row.total_trades}</td>
                <td>{number(row.total_volume)}</td>
                <td className={row.total_realised_pnl < 0 ? 'loss' : 'gain'}>{pnl(row.total_realised_pnl)}</td>
                <td>{row.winning_trades}</td>
                <td>{row.losing_trades}</td>
                <td>{row.win_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function Analytics({ data }) {
  return (
    <>
      <p className="note">Average realised P/L per trade: {pnl(data.overview.average_pnl)}</p>
      <PerformanceTable title="Client performance" rows={data.clients} nameKey="client_id" nameLabel="Client" />
      <PerformanceTable title="Instrument performance" rows={data.instruments} nameKey="instrument" nameLabel="Instrument" />
    </>
  )
}
