"""Trading analytics calculated from the trades stored in the database."""
import pandas as pd
from sqlalchemy.orm import Session

from backend.app.models import Trade


def load_trades(db: Session):
    """Read every trade into a DataFrame and mark winners and losers."""
    trades = pd.read_sql(db.query(Trade).statement, db.connection())
    # A trade with exactly 0 P/L is neither a win nor a loss
    trades["is_win"] = trades["realised_pnl"] > 0
    trades["is_loss"] = trades["realised_pnl"] < 0
    return trades


def percentage(part, total):
    if total == 0:
        return 0.0
    return round(part / total * 100, 2)


def get_overview(db: Session):
    trades = load_trades(db)
    total_trades = len(trades)
    total_pnl = float(trades["realised_pnl"].sum())
    winning_trades = int(trades["is_win"].sum())

    return {
        "total_trades": total_trades,
        "total_clients": int(trades["client_id"].nunique()),
        "total_volume": round(float(trades["quantity"].sum()), 2),
        "total_realised_pnl": round(total_pnl, 2),
        "winning_trades": winning_trades,
        "losing_trades": int(trades["is_loss"].sum()),
        "win_rate": percentage(winning_trades, total_trades),
        "average_pnl": round(total_pnl / total_trades, 2) if total_trades else 0.0,
    }


def get_performance(db: Session, group_column: str):
    """Performance per client ("client_id") or per instrument ("instrument")."""
    trades = load_trades(db)
    results = []

    for name, group in trades.groupby(group_column):
        winning_trades = int(group["is_win"].sum())
        results.append({
            group_column: name,
            "total_trades": len(group),
            "total_volume": round(float(group["quantity"].sum()), 2),
            "total_realised_pnl": round(float(group["realised_pnl"].sum()), 2),
            "winning_trades": winning_trades,
            "losing_trades": int(group["is_loss"].sum()),
            "win_rate": percentage(winning_trades, len(group)),
        })

    # Most profitable first
    results.sort(key=lambda item: item["total_realised_pnl"], reverse=True)
    return results


def get_pnl_timeline(db: Session):
    """Realised P/L per closing date, plus the running total."""
    trades = load_trades(db)
    results = []
    running_total = 0.0

    daily_pnl = trades.groupby(pd.to_datetime(trades["closed_at"]).dt.date)["realised_pnl"].sum()

    for day, pnl in daily_pnl.items():
        running_total += float(pnl)
        results.append({
            "date": str(day),
            "realised_pnl": round(float(pnl), 2),
            "cumulative_pnl": round(running_total, 2),
        })

    return results
