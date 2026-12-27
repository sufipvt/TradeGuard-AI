import pandas as pd
from pydantic import ValidationError
from sqlalchemy.orm import Session

from backend.app.schemas import TradeRecord
from backend.app.models import Trade


def process_trade_csv(file, db: Session):

    # Read uploaded CSV
    df = pd.read_csv(file)

    # Required columns
    required_columns = [
        "trade_id",
        "client_id",
        "instrument",
        "side",
        "quantity",
        "entry_price",
        "exit_price",
        "realised_pnl",
        "opened_at",
        "closed_at"
    ]

    # Check whether all required columns exist
    for column in required_columns:
        if column not in df.columns:
            raise ValueError(f"Missing required column: {column}")

    valid_trades = []
    rejected_trades = []

    # Validate each row
    for index, row in df.iterrows():

        try:
            # Empty cells would otherwise become the text "nan"
            missing = [column for column in required_columns if pd.isna(row[column])]
            if missing:
                raise ValueError(f"Missing value for: {', '.join(missing)}")

            trade_data = TradeRecord(
                trade_id=str(row["trade_id"]),
                client_id=str(row["client_id"]),
                instrument=str(row["instrument"]),
                side=str(row["side"]).upper(),
                quantity=float(row["quantity"]),
                entry_price=float(row["entry_price"]),
                exit_price=float(row["exit_price"]),
                realised_pnl=float(row["realised_pnl"]),
                opened_at=pd.to_datetime(row["opened_at"]).to_pydatetime(),
                closed_at=pd.to_datetime(row["closed_at"]).to_pydatetime()
            )

            valid_trades.append(trade_data)

        except ValidationError as e:

            rejected_trades.append({
                "row": index + 2,
                "reason": "; ".join(
                    f"{error['loc'][0]}: {error['msg']}" for error in e.errors()
                )
            })

        except (ValueError, TypeError) as e:

            rejected_trades.append({
                "row": index + 2,
                "reason": str(e)
            })

    # Get existing trade IDs from database
    existing_ids = {
        row[0] for row in db.query(Trade.trade_id).all()
    }

    seen_ids = existing_ids.copy()
    unique_trades = []

    # Detect duplicate trade IDs
    for trade in valid_trades:

        if trade.trade_id in seen_ids:

            rejected_trades.append({
                "trade_id": trade.trade_id,
                "reason": f"Duplicate trade_id: {trade.trade_id}"
            })

        else:
            unique_trades.append(trade)
            seen_ids.add(trade.trade_id)

    # Convert Pydantic records into SQLAlchemy records
    database_trades = []

    for trade in unique_trades:

        database_trade = Trade(
            trade_id=trade.trade_id,
            client_id=trade.client_id,
            instrument=trade.instrument,
            side=trade.side,
            quantity=trade.quantity,
            entry_price=trade.entry_price,
            exit_price=trade.exit_price,
            realised_pnl=trade.realised_pnl,
            opened_at=trade.opened_at,
            closed_at=trade.closed_at
        )

        database_trades.append(database_trade)

    # Save records to database
    try:
        db.add_all(database_trades)
        db.commit()

    except Exception:
        db.rollback()
        raise

    # Return upload summary
    return {
        "total_records": len(df),
        "successful_records": len(unique_trades),
        "rejected_records": len(rejected_trades),
        "rejected_details": rejected_trades
    }