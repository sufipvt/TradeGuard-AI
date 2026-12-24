from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

class TradeRecord(BaseModel):
    trade_id : str
    client_id : str
    instrument : str

    side : Literal['BUY', 'SELL']
    quantity : float = Field(gt=0)
    entry_price : float = Field(gt=0)
    exit_price : float = Field(gt=0)

    realised_pnl: float

    opened_at: datetime
    closed_at: datetime