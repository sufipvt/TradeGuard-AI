from fastapi import FastAPI
from backend.app.schemas import TradeRecord
from backend.app.database import Base, engine
from backend.app import models
from fastapi import UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database import SessionLocal
from backend.app.services.trade_service import process_trade_csv

app = FastAPI (
    title="Tradeguard AI",
    description="Trading Analytics and Risk Intelligence Platform",
    version="1.0.0"
)

Base.metadata.create_all(bind=engine)


@app.get("/")
def home():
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
    try:
        result = process_trade_csv(file.file, db)

        return {
            "message": "Trade upload processed",
            **result
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
