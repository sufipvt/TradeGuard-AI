import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { number, pnl, shortDate } from '../format.js'

const BLUE = '#2a78d6' // neutral values and gains
const RED = '#e34948' // losses
const GRAY = '#9aa3b2' // break-even
const GRID = '#e8ebf0'
const AXIS = { fontSize: 12, tickLine: false, axisLine: false }
const signColor = (value) => (value < 0 ? RED : BLUE)

function ChartCard({ title, note, wide, height = 260, children }) {
  return (
    <section className={wide ? 'card wide' : 'card'}>
      <h2>{title}</h2>
      <p className="note">{note}</p>
      <ResponsiveContainer width="100%" height={height}>
        {children}
      </ResponsiveContainer>
    </section>
  )
}

// Hover box: a heading followed by one "label: value" line per fact
function Hover({ active, payload, describe }) {
  if (!active || !payload?.length) return null
  const [title, rows] = describe(payload[0].payload)

  return (
    <div className="tooltip">
      <strong>{title}</strong>
      {rows.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <b>{value}</b>
        </div>
      ))}
    </div>
  )
}

const hover = (describe) => <Tooltip cursor={{ fill: '#f1f4f8' }} content={<Hover describe={describe} />} />

// Puts the value just past the end of a horizontal bar, left of it for losses
function BarValue({ x, y, width, height, value, format }) {
  const left = Math.min(x, x + width)
  const right = Math.max(x, x + width)

  return (
    <text
      x={value < 0 ? left - 6 : right + 6}
      y={y + height / 2}
      textAnchor={value < 0 ? 'end' : 'start'}
      dominantBaseline="central"
      fontSize={12}
      fill="#172033"
    >
      {format(value)}
    </text>
  )
}

// Ranked horizontal bars, one row per client or instrument
function RankedBars({ title, note, data, nameKey, valueKey, format, describe }) {
  const hasLoss = data.some((item) => item[valueKey] < 0)

  return (
    <ChartCard title={title} note={note} height={Math.max(220, data.length * 30)}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 8 }}>
        {/* padding leaves room for the value labels */}
        <XAxis type="number" hide padding={{ left: hasLoss ? 64 : 0, right: 64 }} />
        <YAxis type="category" dataKey={nameKey} {...AXIS} width={70} interval={0} />
        {hasLoss && <ReferenceLine x={0} stroke="#aab2c0" />}
        {hover(describe)}
        <Bar dataKey={valueKey} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((item) => (
            <Cell key={item[nameKey]} fill={signColor(item[valueKey])} />
          ))}
          <LabelList dataKey={valueKey} content={<BarValue format={format} />} />
        </Bar>
      </BarChart>
    </ChartCard>
  )
}

const performanceRows = (item) => [
  ['Realised P/L', pnl(item.total_realised_pnl)],
  ['Trades', item.total_trades],
  ['Win rate', `${item.win_rate}%`],
  ['Volume', number(item.total_volume)],
]

export default function Dashboard({ data }) {
  const { overview, clients, instruments, timeline } = data

  const cards = [
    ['Total Trades', number(overview.total_trades), `${instruments.length} instruments`],
    ['Total Clients', number(overview.total_clients)],
    ['Total Volume', number(overview.total_volume), 'lots, all instruments'],
    ['Realised P/L', pnl(overview.total_realised_pnl), `${pnl(overview.average_pnl)} per trade`],
    ['Win Rate', `${overview.win_rate}%`, `${overview.winning_trades} of ${overview.total_trades} trades`],
  ]

  const outcomes = [
    { name: 'Winning', trades: overview.winning_trades, color: BLUE },
    { name: 'Losing', trades: overview.losing_trades, color: RED },
    { name: 'Break-even', trades: overview.total_trades - overview.winning_trades - overview.losing_trades, color: GRAY },
  ].filter((outcome) => outcome.trades > 0)

  const share = (trades) => `${Math.round((trades / overview.total_trades) * 100)}%`
  const byTrades = [...instruments].sort((a, b) => b.total_trades - a.total_trades)
  const shownClients = clients.length > 12 ? [...clients.slice(0, 6), ...clients.slice(-6)] : clients

  const dayRows = (day) => [
    ['That day', pnl(day.realised_pnl)],
    ['Running total', pnl(day.cumulative_pnl)],
  ]

  // Where the line crosses zero, as a fraction from the top, to split blue and red
  const totals = timeline.map((day) => day.cumulative_pnl)
  const top = Math.max(0, ...totals)
  const bottom = Math.min(0, ...totals)
  const zero = top === bottom ? 1 : top / (top - bottom)

  return (
    <>
      <div className="stats">
        {cards.map(([label, value, detail]) => (
          <div className="card stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <span>{detail}</span>
          </div>
        ))}
      </div>

      <div className="charts">
        <ChartCard title="Cumulative realised P/L" note="Running total by closing date. Blue is above zero, red below." wide>
          <AreaChart data={timeline} margin={{ left: 0, right: 12, top: 8 }}>
            <defs>
              {[['pnlLine', 1, 1], ['pnlFill', 0.18, 0.18]].map(([id, above, below]) => (
                <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset={zero} stopColor={BLUE} stopOpacity={above} />
                  <stop offset={zero} stopColor={RED} stopOpacity={below} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="date" {...AXIS} tickFormatter={shortDate} minTickGap={24} />
            <YAxis {...AXIS} tickFormatter={number} width={70} />
            <ReferenceLine y={0} stroke="#aab2c0" />
            {hover((day) => [shortDate(day.date), dayRows(day)])}
            <Area
              dataKey="cumulative_pnl"
              stroke="url(#pnlLine)"
              fill="url(#pnlFill)"
              strokeWidth={2}
              dot={timeline.length < 2}
              isAnimationActive={false}
            />
          </AreaChart>
        </ChartCard>

        <ChartCard title="Daily realised P/L" note="Gain or loss closed on each day" wide height={200}>
          <BarChart data={timeline} margin={{ left: 0, right: 12 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="date" {...AXIS} tickFormatter={shortDate} minTickGap={24} />
            <YAxis {...AXIS} tickFormatter={number} width={70} />
            <ReferenceLine y={0} stroke="#aab2c0" />
            {hover((day) => [shortDate(day.date), dayRows(day)])}
            <Bar dataKey="realised_pnl" maxBarSize={28} radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {timeline.map((day) => (
                <Cell key={day.date} fill={signColor(day.realised_pnl)} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>

        <RankedBars
          title="Client performance"
          note={clients.length > 12 ? 'Top 6 and bottom 6 by realised P/L' : 'Realised P/L, best to worst'}
          data={shownClients}
          nameKey="client_id"
          valueKey="total_realised_pnl"
          format={pnl}
          describe={(client) => [client.client_id, performanceRows(client)]}
        />

        <RankedBars
          title="Instrument P/L"
          note="Realised P/L, best to worst"
          data={instruments}
          nameKey="instrument"
          valueKey="total_realised_pnl"
          format={pnl}
          describe={(item) => [item.instrument, performanceRows(item)]}
        />

        <RankedBars
          title="Trading distribution"
          note="Number of trades and share per instrument"
          data={byTrades}
          nameKey="instrument"
          valueKey="total_trades"
          format={(trades) => `${trades} (${share(trades)})`}
          describe={(item) => [item.instrument, performanceRows(item)]}
        />

        <section className="card">
          <h2>Winning vs losing trades</h2>
          <p className="note">Share of all trades</p>
          <div className="donut">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={outcomes} dataKey="trades" innerRadius={65} outerRadius={95} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
                  {outcomes.map((outcome) => (
                    <Cell key={outcome.name} fill={outcome.color} />
                  ))}
                </Pie>
                {hover((outcome) => [outcome.name, [['Trades', outcome.trades], ['Share', share(outcome.trades)]]])}
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{overview.win_rate}%</strong>
              <span>win rate</span>
            </div>
          </div>
          <ul className="legend">
            {outcomes.map((outcome) => (
              <li key={outcome.name}>
                <i style={{ background: outcome.color }} />
                {outcome.name}: {outcome.trades} ({share(outcome.trades)})
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
