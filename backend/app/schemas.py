from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class TradeRecord(BaseModel):
    # Reject "inf" and "nan" numbers, which would corrupt the analytics
    model_config = ConfigDict(allow_inf_nan=False)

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


class ExplainRequest(BaseModel):
    # Identifies an alert that the rule engine has already generated
    alert_type: str
    client_id: str
    trade_id: str | None = None
