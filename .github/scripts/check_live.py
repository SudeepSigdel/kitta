"""Ask the live website and API for their main data and fail if any of it is missing.

Run by .github/workflows/live-check.yml; also works by hand: python .github/scripts/check_live.py
"""
import json
import os
import re
import sys
import time
import urllib.request
from datetime import date

SITE = os.environ.get("SITE_URL", "https://kitta.sudeepsigdel.com.np")
API = os.environ.get("API_URL", "https://kitta-api.sudeepsigdel.com.np")
TRIES, WAIT = 3, int(os.environ.get("RETRY_SECONDS", "40"))  # long enough to ride out a restart


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "kitta-live-check"})
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read().decode("utf-8", "replace")


def api(path):
    return json.loads(get(API + path))


def has(path, key, at_least=1):
    def check():
        data = api(path)
        found = len(data[key] if key else data)
        assert found >= at_least, f"{path}: only {found} of at least {at_least} entries"
    return check


def status():
    data = api("/api/status")
    assert data["healthy"], "data is not current: " + "; ".join(map(str, data["problems"]))


def recently_checked():
    # The evening job writes this date. The limit allows for the long Dashain break.
    checked = api("/api/funds")["checked"]
    age = (date.today() - date.fromisoformat(checked)).days
    assert age <= 14, f"company data was last refreshed {age} days ago ({checked})"


def website():
    for path in ("/", "/calendar", "/stocks/NABIL"):
        page = get(SITE + path)
        assert 'id="root"' in page, f"{path} is not the app's page"
    script = re.search(r'src="(/assets/[^"]+\.js)"', get(SITE + "/"))
    assert script, "the home page loads no script"
    assert len(get(SITE + script.group(1))) > 10_000, "the app's script is missing or empty"


CHECKS = {
    "website": website,
    "status": status,
    "company data age": recently_checked,
    "quotes": has("/api/market/quotes", "quotes", 100),
    "overview": has("/api/market/overview", "totals"),
    "screener": has("/api/screener", "rows", 100),
    "calendar": has("/api/events/upcoming", "events", 0),
    "dividends": has("/api/dividends", "dividends"),
    "funds": has("/api/funds", "funds"),
    "names": has("/api/names", None, 100),
    "broker accumulation": has("/api/accumulation", "sessions"),
    "brokers of one share": has("/api/brokers/NABIL", "buyers"),
    "price history": has("/api/market/history/NABIL", "bars", 100),
    "company": has("/api/companies/NABIL", "quote"),
}


def main():
    failed = dict(CHECKS)
    errors = {}
    for attempt in range(TRIES):
        if attempt:
            time.sleep(WAIT)
        for name, check in list(failed.items()):
            try:
                check()
                del failed[name]
            except Exception as error:  # any failure is a failed check
                errors[name] = f"{type(error).__name__}: {error}"
        if not failed:
            break
    for name in CHECKS:
        print(f"FAIL  {name}: {errors[name]}" if name in failed else f"ok    {name}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
