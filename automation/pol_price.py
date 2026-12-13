"""Public indicative POL/USDT quote. No trading or private exchange access."""

import json
import time
from decimal import Decimal
from urllib.request import HTTPRedirectHandler, Request, build_opener

URL = "https://open-api.bingx.com/openApi/spot/v1/ticker/24hr?symbol=POL-USDT"


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read_price():
    request = Request(URL, headers={"Accept": "application/json", "User-Agent": "dark-tales-fee-reference/1.0"})
    with build_opener(NoRedirects()).open(request, timeout=20) as response:
        data = json.loads(response.read(1024 * 1024))
    if data.get("code") != 0 or not isinstance(data.get("data"), list):
        raise ValueError("No valid quote.")
    quote = next(item for item in data["data"] if item.get("symbol") == "POL-USDT")
    timestamp = int(data["timestamp"])
    age = time.time() - timestamp / 1000
    price = Decimal(str(quote["lastPrice"]))
    if not -30 <= age <= 120 or not price.is_finite() or price <= 0:
        raise ValueError("Quote is stale or invalid.")
    return {"price_usdt": str(price), "timestamp_ms": timestamp, "age_seconds": age, "source": URL}


if __name__ == "__main__":
    try:
        print(json.dumps(read_price()))
    except Exception:
        print(json.dumps({"error": "PRICE_REFERENCE_UNAVAILABLE"}))
        raise SystemExit(1)
