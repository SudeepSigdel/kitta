"""Company events, brokers and the market calendar, read from the nightly files."""

from datetime import datetime

from fastapi import APIRouter, HTTPException

from app.market import company_store
from app.trading.calendar import NEPAL_TZ

router = APIRouter()


@router.get("/api/events/upcoming")
def upcoming_events():
    return {"events": company_store.upcoming(datetime.now(NEPAL_TZ).date())}


@router.get("/api/events/company/{symbol:path}")
def company_events(symbol: str):
    record = company_store.read_company(symbol)
    if record is None:
        raise HTTPException(status_code=404, detail="Nothing recorded for this security yet")
    return record


@router.get("/api/funds")
def funds():
    return company_store.read_json(company_store.FUNDS_FILE) or {"checked": None, "funds": []}


@router.get("/api/brokers/{symbol:path}")
def brokers(symbol: str):
    summary = company_store.read_json(company_store.BROKERS_FILE)
    entry = summary and summary["symbols"].get(symbol.upper())
    if not entry:
        raise HTTPException(status_code=404, detail="No broker figures for this security")
    return {"symbol": symbol.upper(), "session_date": summary["session_date"], **entry}
