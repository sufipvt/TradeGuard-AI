"""Simple rule-based risk indicators.

Alerts are calculated on every request and never stored, so calling the
endpoint again cannot create duplicates. They are indicators for a human to
review, not proof of fraud or market manipulation.
"""
from collections import Counter
from datetime import timedelta

from sqlalchemy.orm import Session

from backend.app.models import Trade

# ---- All thresholds live here ----
LARGE_TRADE_MULTIPLIER = 3      # quantity > 3 x average quantity
LARGE_LOSS_MULTIPLIER = 3       # loss > 3 x average losing trade
HIGH_SEVERITY_MULTIPLIER = 5    # 5 x average or more is HIGH, otherwise MEDIUM
FREQUENCY_TRADE_COUNT = 5       # this many trades ...
FREQUENCY_WINDOW_MINUTES = 10   # ... opened within this many minutes
CONCENTRATION_MIN_TRADES = 5    # ignore clients with fewer trades
CONCENTRATION_SHARE = 0.8       # 80% or more in one instrument


def make_alert(alert_type, severity, client_id, trade_id, title, description, reason):
    return {
        "alert_type": alert_type,
        "severity": severity,
        "client_id": client_id,
        "trade_id": trade_id,
        "title": title,
        "description": description,
        "reason": reason,
    }


def severity_for(value, average):
    return "HIGH" if value >= HIGH_SEVERITY_MULTIPLIER * average else "MEDIUM"


def find_large_trades(trades):
    if not trades:
        return []

    average = sum(trade.quantity for trade in trades) / len(trades)
    alerts = []

    for trade in trades:
        if trade.quantity > LARGE_TRADE_MULTIPLIER * average:
            alerts.append(make_alert(
                "UNUSUAL_TRADE_VOLUME", severity_for(trade.quantity, average),
                trade.client_id, trade.trade_id,
                "Unusually Large Trade",
                "Trade quantity is significantly higher than the average.",
                f"Quantity {trade.quantity:g} is above {LARGE_TRADE_MULTIPLIER}x "
                f"the average of {average:.2f}.",
            ))

    return alerts


def find_large_losses(trades):
    losses = [-trade.realised_pnl for trade in trades if trade.realised_pnl < 0]
    if not losses:
        return []

    average_loss = sum(losses) / len(losses)
    alerts = []

    for trade in trades:
        loss = -trade.realised_pnl
        if loss > LARGE_LOSS_MULTIPLIER * average_loss:
            alerts.append(make_alert(
                "LARGE_REALISED_LOSS", severity_for(loss, average_loss),
                trade.client_id, trade.trade_id,
                "Large Realised Loss",
                "Realised loss is much larger than the typical losing trade.",
                f"Loss of {loss:,.2f} is above {LARGE_LOSS_MULTIPLIER}x "
                f"the average loss of {average_loss:,.2f}.",
            ))

    return alerts


def group_by_client(trades):
    clients = {}
    for trade in trades:
        clients.setdefault(trade.client_id, []).append(trade)
    return clients


def find_high_frequency(trades):
    window = timedelta(minutes=FREQUENCY_WINDOW_MINUTES)
    alerts = []

    for client_id, client_trades in group_by_client(trades).items():
        times = sorted(trade.opened_at for trade in client_trades)

        # Sliding window: find the most trades opened within any one window
        busiest = 0
        start = 0
        for end in range(len(times)):
            while times[end] - times[start] > window:
                start += 1
            busiest = max(busiest, end - start + 1)

        # One alert per client, not one per trade
        if busiest >= FREQUENCY_TRADE_COUNT:
            alerts.append(make_alert(
                "HIGH_TRADING_FREQUENCY", "MEDIUM", client_id, None,
                "High Trading Frequency",
                "Client opened many trades in a short time.",
                f"{busiest} trades opened within {FREQUENCY_WINDOW_MINUTES} minutes.",
            ))

    return alerts


def find_concentration(trades):
    alerts = []

    for client_id, client_trades in group_by_client(trades).items():
        if len(client_trades) < CONCENTRATION_MIN_TRADES:
            continue

        counts = Counter(trade.instrument for trade in client_trades)
        instrument, count = counts.most_common(1)[0]
        share = count / len(client_trades)

        if share >= CONCENTRATION_SHARE:
            alerts.append(make_alert(
                "INSTRUMENT_CONCENTRATION", "LOW", client_id, None,
                "Instrument Concentration",
                "Client activity is heavily concentrated in one instrument.",
                f"{count} of {len(client_trades)} trades ({share:.0%}) are in {instrument}.",
            ))

    return alerts


def get_alerts(db: Session):
    trades = db.query(Trade).all()
    alerts = (
        find_large_trades(trades)
        + find_large_losses(trades)
        + find_high_frequency(trades)
        + find_concentration(trades)
    )

    severity_order = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
    alerts.sort(key=lambda alert: severity_order[alert["severity"]])
    return alerts


def get_summary(db: Session):
    alerts = get_alerts(db)
    return {
        "total_alerts": len(alerts),
        "by_severity": Counter(alert["severity"] for alert in alerts),
        "by_type": Counter(alert["alert_type"] for alert in alerts),
    }
