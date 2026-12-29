"""A sitemap built from the securities that traded, so new listings appear by themselves."""

from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends
from fastapi.responses import Response

from app.api.deps import get_market_service
from app.market.service import MarketService

router = APIRouter()

SITE = "https://kitta.sudeepsigdel.com.np"
PAGES = ["/", "/markets", "/screener", "/calendar", "/funds", "/brokers", "/dividends", "/learn", "/privacy", "/compare", "/tools", "/my-shares", "/trust"]


@router.get("/sitemap.xml")
def sitemap(market: MarketService = Depends(get_market_service)):
    paths = PAGES + [f"/stocks/{symbol}" for symbol in sorted(market.quote_symbols()) if symbol.isalnum()]
    urls = "".join(f"<url><loc>{escape(SITE + path)}</loc></url>" for path in paths)
    body = f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>'
    return Response(body, media_type="application/xml", headers={"Cache-Control": "public, max-age=3600"})
