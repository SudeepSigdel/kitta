from app.api.routes.sitemap import SITE, sitemap


class Market:
    def quote_symbols(self):
        return {"NABIL", "NICA", "BAD/1"}


def test_sitemap_lists_pages_and_traded_shares():
    body = sitemap(Market()).body.decode()
    assert f"<loc>{SITE}/stocks/NABIL</loc>" in body and f"<loc>{SITE}/calendar</loc>" in body
    assert "BAD/1" not in body
