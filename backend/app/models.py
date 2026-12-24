from sqlalchemy import Column, Integer, String, Float, DateTime
from backend.app.database import Base


class Trade(Base):

    __tablename__ = "trades"

    id = Column(Integer, primary_key=True, index=True)

    trade_id = Column(String, unique=True, index=True)
    client_id = Column(String, index=True)

    instrument = Column(String)
    side = Column(String)

    quantity = Column(Float)
    entry_price = Column(Float)
    exit_price = Column(Float)

    realised_pnl = Column(Float)

    opened_at = Column(DateTime)
    closed_at = Column(DateTime)