# TradeGuard AI

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white) ![Pydantic](https://img.shields.io/badge/Pydantic-E92063?style=flat-square&logo=pydantic&logoColor=white) ![Pandas](https://img.shields.io/badge/Pandas-150458?style=flat-square&logo=pandas&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

Trading analytics and risk intelligence dashboard. Upload a CSV of trade records and see performance analytics and explainable, rule-based risk indicators.

It is a demonstration MVP that runs on **synthetic** MT5-style data. It is not a trading bot, financial advice, real-time surveillance, or a certified fraud detection or compliance tool.

**[Live demo](https://tradeguard-ai-qv7o.onrender.com)** (free hosting, so it may take about a minute to wake up; use synthetic data only)

![TradeGuard AI dashboard on synthetic data](docs/images/dashboard.png)

## How it works

```mermaid
flowchart LR
    A[CSV upload] --> B{Pydantic row<br/>validation}
    B -- invalid --> R[Rejection report<br/>with reasons]
    B -- valid --> C{Duplicate<br/>trade ID?}
    C -- yes --> R
    C -- no --> D[(SQLite)]
    D --> E[P/L analytics]
    D --> F[Four risk rules]
    F -. optional .-> G[LLM rewords<br/>the alert]
    E --> H[Dashboard]
    F --> H
```

The rules decide what is risky. The LLM only rewrites an alert in plain English and never makes a risk decision.

![Risk alerts, each with a plain reason](docs/images/risk-alerts.png)

## Features

- CSV upload with column and row validation, duplicate `trade_id` detection, and a rejection report
- Overview metrics, client and instrument performance, cumulative P/L
- Four rule-based risk indicators with severity and a plain reason
- Optional AI wording of an existing alert (Groq)
- React dashboard with charts, empty, loading and error states

## Technology

Python, FastAPI, SQLAlchemy, SQLite, Pydantic, Pandas, React, Vite, Recharts.

## Structure

```
backend/
  app/
    main.py          API routes
    database.py      SQLite connection
    models.py        Trade table
    schemas.py       Pydantic validation
    services/
      trade_service.py      CSV ingestion
      analytics_service.py  metrics
      risk_service.py       risk rules and thresholds
      ai_service.py         optional Groq explanation
  test_data/         demo_trades.csv (synthetic demo data)
frontend/
  src/
    api.js           backend URL and requests
    App.jsx          sidebar, data loading
    pages/           Dashboard, Analytics, RiskAlerts, Upload
```

Flow: CSV → FastAPI → Pydantic validation → SQLite → analytics and risk services → JSON → React.

## Setup and run

Requires Python 3.12+ and Node.js 20.19+ or 22.12+. Commands are PowerShell.

**Backend** (run from the project root, because the database path is relative):

```powershell
python -m venv venv
venv\Scripts\python -m pip install -r requirements.txt
venv\Scripts\python -m uvicorn backend.app.main:app --reload
```

API: http://127.0.0.1:8000 (interactive docs at `/docs`).

**Frontend** (second terminal):

```powershell
cd frontend
npm install
npm run dev
```

Dashboard: http://localhost:5173. Then upload `backend/test_data/demo_trades.csv`.

To start the demo from an empty database, stop the backend and delete `tradeguard.db`. This removes all uploaded trades.

## Run with Docker

Needs Docker Desktop. Stop any backend already using port 8000, then:

```powershell
docker compose up --build
```

Open http://localhost:8000. Stop with `Ctrl+C`. Data is kept in a Docker volume; `docker compose down -v` deletes it.

If the build fails with `CERTIFICATE_VERIFY_FAILED`, antivirus or a proxy is re-signing HTTPS. Export its root certificate from Windows (`certlm.msc` > Trusted Root Certification Authorities, format Base-64) into `certs/` with a `.crt` extension and rebuild. These files are git-ignored.

## Deploy to Render

The repository includes `render.yaml`, which runs the API and the dashboard as one web service.

1. Push the repository to GitHub.
2. In Render, choose **New > Blueprint** and select the repository.
3. Enter `GROQ_API_KEY` when asked (leave it empty to turn AI explanations off).

On the free plan the service sleeps when idle, so the first request is slow, and the disk is temporary: uploaded trades are lost on restart and the demo data is loaded again. The public URL has no login, so anyone with it can view and upload data. Use synthetic data only.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `GROQ_API_KEY` | `.env` in the project root | Enables AI explanations. Optional. |
| `GROQ_MODEL` | `.env` | Defaults to `openai/gpt-oss-20b`. |
| `SEED_DEMO_DATA` | server | Set to `1` to load the demo CSV into an empty database. |
| `VITE_API_URL` | `frontend/.env` | Backend URL. Defaults to `http://127.0.0.1:8000`. |

See `.env.example`. Restart the server after editing. The key stays on the backend. With AI enabled, the alert's fields (including client and trade IDs) are sent to Groq.

## API endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/`, `/health` | Status |
| POST | `/validate-trade` | Validate one trade (not saved) |
| POST | `/upload-trades` | Upload a CSV (form field `file`) |
| GET | `/analytics/overview` | Totals, win rate, average P/L |
| GET | `/analytics/clients` | Per client, sorted by realised P/L |
| GET | `/analytics/instruments` | Per instrument |
| GET | `/analytics/pnl-timeline` | Daily and cumulative P/L |
| GET | `/risk/alerts` | All risk indicators |
| GET | `/risk/summary` | Counts by severity and type |
| POST | `/risk/explain` | `{alert_type, client_id, trade_id}` of an existing alert |

## CSV format

```csv
trade_id,client_id,instrument,side,quantity,entry_price,exit_price,realised_pnl,opened_at,closed_at
T101,C001,XAUUSD,BUY,1.5,2300,2310,150,2026-12-20 10:00:00,2026-12-20 10:30:00
```

`side` is BUY or SELL; quantity and prices must be positive.

## Risk rules

Thresholds are at the top of `backend/app/services/risk_service.py`.

| Indicator | Rule | Severity |
|---|---|---|
| Unusually large trade | quantity > 3× average quantity | HIGH at 5×, else MEDIUM |
| Large realised loss | loss > 3× average losing trade | HIGH at 5×, else MEDIUM |
| High trading frequency | 5+ trades opened within 10 minutes | MEDIUM |
| Instrument concentration | 80%+ of a client's trades (min. 5) in one instrument | LOW |

**These are potential risk indicators that require human review. They do not prove fraud or market manipulation.**

## Limitations and assumptions

- `realised_pnl` is taken from the CSV as given, in a single account currency; it is not recalculated from prices.
- Volume and the large-trade rule add quantities across instruments, although lot sizes differ between instruments.
- Averages include the outliers themselves, so very small datasets may raise few alerts.
- Analytics and alerts are recalculated from all trades on each request. This suits demo-sized data, not large volumes.
- No authentication, user accounts or rate limiting. Uploads are limited to 2 MB.
- Timestamps are assumed to be in one timezone.
