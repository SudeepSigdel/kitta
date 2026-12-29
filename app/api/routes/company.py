"""Company events, brokers and the market calendar, read from the nightly files."""

from datetime import datetime

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

from app.market import company_store, floorsheet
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


@router.get("/api/names")
def names():
    return JSONResponse(company_store.names(), headers={"Cache-Control": "public, max-age=3600"})


@router.get("/api/dividends")
def dividends():
    return JSONResponse({"dividends": company_store.latest_dividends()}, headers={"Cache-Control": "public, max-age=3600"})


@router.get("/api/funds")
def funds():
    return company_store.read_json(company_store.FUNDS_FILE) or {"checked": None, "funds": []}


@router.get("/api/accumulation")
def accumulation():
    """Shares where a few brokers ended up with much of the trading, one way or the other."""
    saved = company_store.read_json(company_store.ACCUMULATION_FILE)
    if not saved:
        return {"sessions": [], "bought": [], "sold": []}
    # Mutual fund units have their own page and mostly move in blocks.
    funds = {f["symbol"] for f in (company_store.read_json(company_store.FUNDS_FILE) or {}).get("funds", [])}
    active = [
        {"symbol": symbol, **entry}
        for symbol, entry in saved["shares"].items()
        if entry["trades"] >= floorsheet.MINIMUM_TRADES and symbol not in funds
    ]

    def ranked(key):
        return sorted(active, key=lambda e: (-e[key], e["symbol"]))[:30]

    return {"sessions": saved["sessions"], "bought": ranked("bought_by_three"), "sold": ranked("sold_by_three")}


@router.get("/api/accumulation/{symbol:path}")
def accumulation_for(symbol: str):
    saved = company_store.read_json(company_store.ACCUMULATION_FILE)
    entry = saved and saved["shares"].get(symbol.upper())
    if not entry:
        raise HTTPException(status_code=404, detail="No broker figures for this security")
    return {"symbol": symbol.upper(), "sessions": saved["sessions"], **entry}


@router.get("/api/brokers/{symbol:path}")
def brokers(symbol: str):
    summary = company_store.read_json(company_store.BROKERS_FILE)
    entry = summary and summary["symbols"].get(symbol.upper())
    if not entry:
        raise HTTPException(status_code=404, detail="No broker figures for this security")
    return {"symbol": symbol.upper(), "session_date": summary["session_date"], **entry}
