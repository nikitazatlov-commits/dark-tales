"""Read-only OpenSea data-access probe. Never logs credentials or response bodies."""

import json
import os
import sys
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

API_URL = "https://api.opensea.io/api/v2/collections?limit=1"
MAX_BODY = 1024 * 1024


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # An API credential is sent only to the exact endpoint above.
        return None


def result(ok, code, message, http_status=None):
    return {
        "ok": ok,
        "code": code,
        "message": message,
        "http_status": http_status,
        "scope": "public_market_data_only",
        "wallet_authorization": "not_tested",
        "checked_at_utc": datetime.now(timezone.utc).isoformat(),
    }


def check_access(api_key, open_request=None):
    key = (api_key or "").strip()
    if not key:
        return result(False, "MISSING_SECRET", "Add the OPENSEA_API_KEY repository Actions secret.")
    if not key.isascii() or any(char.isspace() or ord(char) < 33 for char in key):
        return result(False, "INVALID_SECRET", "The secret contains unsupported whitespace or characters.")

    request = Request(API_URL, headers={
        "X-API-KEY": key,
        "Accept": "application/json",
        "User-Agent": "dark-tales-api-connection-check/1.0",
    }, method="GET")
    open_request = open_request or build_opener(NoRedirects()).open
    try:
        with open_request(request, timeout=20) as response:
            status = response.status
            if status != 200:
                return result(False, "HTTP_ERROR", "The API did not return HTTP 200.", status)
            content_type = response.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
            if content_type != "application/json":
                return result(False, "INVALID_RESPONSE", "Expected a JSON API response.", status)
            body = response.read(MAX_BODY + 1)
            if len(body) > MAX_BODY:
                return result(False, "INVALID_RESPONSE", "The API response exceeded the size limit.", status)
            try:
                data = json.loads(body)
            except (ValueError, UnicodeError):
                return result(False, "INVALID_RESPONSE", "The API response was not valid JSON.", status)
            if (not isinstance(data, dict)
                    or not isinstance(data.get("collections"), list)
                    or not all(isinstance(item, dict) for item in data["collections"])):
                return result(False, "INVALID_RESPONSE", "The API response did not contain the expected collections array.", status)
            return result(True, "DATA_ACCESS_CONFIRMED", "The configured OpenSea data request succeeded.", status)
    except HTTPError as error:
        messages = {
            401: ("AUTHENTICATION_FAILED", "OpenSea rejected authentication. Check the saved API key."),
            403: ("ACCESS_DENIED", "OpenSea denied the request. Check account access and platform restrictions."),
            429: ("RATE_LIMITED", "OpenSea rate-limited the request. Wait before starting another run."),
        }
        if 300 <= error.code < 400:
            return result(False, "REDIRECT_BLOCKED", "An API redirect was blocked; the key was not forwarded.", error.code)
        code, message = messages.get(error.code, ("HTTP_ERROR", "OpenSea returned an HTTP error."))
        return result(False, code, message, error.code)
    except (URLError, TimeoutError, OSError):
        return result(False, "NETWORK_ERROR", "The API could not be reached. No access was confirmed.")
    except Exception:
        # Exception messages may contain request details; report only a fixed code.
        return result(False, "CHECK_FAILED", "The connection check failed. No access was confirmed.")


def main(env=None, open_request=None, output=None):
    env = os.environ if env is None else env
    output = sys.stdout if output is None else output
    report = check_access(env.get("OPENSEA_API_KEY"), open_request)
    print(json.dumps(report), file=output)
    summary = env.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write("## OpenSea connection check\n\n")
            handle.write(f"- Result: {report['code']}\n")
            handle.write(f"- HTTP status: {report['http_status']}\n")
            handle.write(f"- Checked at (UTC): {report['checked_at_utc']}\n")
            handle.write("- Scope: public market data only.\n")
            handle.write("- Wallet authorization, minting and trading: not tested.\n")
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
