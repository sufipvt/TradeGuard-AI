import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from backend.app.schemas import ExplainRequest, TradeRecord
from backend.app.database import Base, engine
from backend.app import models
from fastapi import UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database import SessionLocal
from backend.app.services.trade_service import process_trade_csv
from backend.app.services import ai_service, analytics_service, risk_service

load_dotenv()  # reads GROQ_API_KEY from .env if the file exists

BACKEND_DIR = Path(__file__).resolve().parents[1]
FRONTEND_BUILD = BACKEND_DIR.parent / "frontend" / "dist"  # exists after "npm run build"
MAX_UPLOAD_BYTES = 2 * 1024 * 1024

app = FastAPI (
    title="Tradeguard AI",
    description="Trading Analytics and Risk Intelligence Platform",
    version="1.0.0"
)

# Allow the React dev server to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

# Hosts with a temporary disk (Render free tier) lose the database on restart,
# so the hosted demo can reload the synthetic data into an empty database
if os.getenv("SEED_DEMO_DATA"):
    with SessionLocal() as db:
        if db.query(models.Trade).first() is None:
            process_trade_csv(BACKEND_DIR / "test_data" / "demo_trades.csv", db)

if FRONTEND_BUILD.is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_BUILD / "assets"), name="assets")


@app.get("/")
def home():
    # On a deployed server the same service also serves the dashboard
    if FRONTEND_BUILD.is_dir():
        return FileResponse(FRONTEND_BUILD / "index.html")

    return{

        "message": "Welcome to Tradeguard AI!",
        "status": "success"
    }

@app.get("/health")
def health_check():
    return {
        "message": "Tradeguard AI is healthy and running!",
        "status": "success"
    }

@app.post("/validate-trade")
def validate_trade(trade: TradeRecord):
    return {
        "message": "Trade record is valid.",
        "status": "success",
        "trade": trade
    }




def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


@app.post("/upload-trades")
def upload_trades(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if file.size > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="CSV file is too large (2 MB maximum).")

    try:
        result = process_trade_csv(file.file, db)

        return {
            "message": "Trade upload processed",
            **result
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/analytics/overview")
def analytics_overview(db: Session = Depends(get_db)):
    return analytics_service.get_overview(db)


@app.get("/analytics/clients")
def analytics_clients(db: Session = Depends(get_db)):
    return analytics_service.get_performance(db, "client_id")


@app.get("/analytics/instruments")
def analytics_instruments(db: Session = Depends(get_db)):
    return analytics_service.get_performance(db, "instrument")


@app.get("/analytics/pnl-timeline")
def analytics_pnl_timeline(db: Session = Depends(get_db)):
    return analytics_service.get_pnl_timeline(db)


@app.get("/risk/alerts")
def risk_alerts(db: Session = Depends(get_db)):
    return risk_service.get_alerts(db)


@app.get("/risk/summary")
def risk_summary(db: Session = Depends(get_db)):
    return risk_service.get_summary(db)


@app.post("/risk/explain")
def risk_explain(request: ExplainRequest, db: Session = Depends(get_db)):
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(status_code=503, detail="AI explanations are off. Set GROQ_API_KEY to enable them.")

    # Only explain alerts the rule engine actually generated
    wanted = (request.alert_type, request.client_id, request.trade_id)
    for alert in risk_service.get_alerts(db):
        if (alert["alert_type"], alert["client_id"], alert["trade_id"]) == wanted:
            try:
                return {"explanation": ai_service.explain_alert(alert)}
            except (OSError, KeyError, IndexError, ValueError):
                raise HTTPException(status_code=502, detail="The AI service could not be reached. Try again later.")

    raise HTTPException(status_code=404, detail="Alert not found.")
