"""Read the project's public OpenSea profile; no wallet authentication or signing."""

import json
import os
import re
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener

from automation.check_opensea import MAX_BODY, NoRedirects, result

USERNAME = "Nikita1Cartmann2"
API_URL = "https://api.opensea.io/api/v2/accounts/" + USERNAME


def inspect_account(api_key, open_request=None):
    key = (api_key or "").strip()
    if not key:
        return result(False, "MISSING_SECRET", "The OPENSEA_API_KEY Actions secret is required.")
    if not key.isascii() or any(char.isspace() or ord(char) < 33 for char in key):
        return result(False, "INVALID_SECRET", "The secret contains unsupported whitespace or characters.")
    request = Request(API_URL, headers={
        "X-API-KEY": key,
        "Accept": "application/json",
        "User-Agent": "dark-tales-public-account-check/1.0",
    }, method="GET")
    open_request = open_request or build_opener(NoRedirects()).open
    try:
        with open_request(request, timeout=20) as response:
            if response.status != 200:
                return result(False, "HTTP_ERROR", "The public account request did not return HTTP 200.", response.status)
            content_type = response.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
            if content_type != "application/json":
                return result(False, "INVALID_PROFILE", "Expected a JSON public account response.", 200)
            body = response.read(MAX_BODY + 1)
            if len(body) > MAX_BODY:
                return result(False, "INVALID_PROFILE", "The account response exceeded the size limit.", 200)
            try:
                data = json.loads(body)
            except (ValueError, UnicodeError):
                return result(False, "INVALID_PROFILE", "The account response was not valid JSON.", 200)
            if not isinstance(data, dict):
                return result(False, "INVALID_PROFILE", "The account response was not an object.", 200)
            username, address = data.get("username"), data.get("address")
            if not isinstance(username, str) or username.casefold() != USERNAME.casefold():
                return result(False, "PROFILE_MISMATCH", "The response did not identify the expected public username.", 200)
            if (not isinstance(address, str) or not re.fullmatch(r"0x[0-9a-fA-F]{40}", address)
                    or int(address[2:], 16) == 0):
                return result(False, "INVALID_PROFILE", "No valid public EVM address was returned.", 200)
            report = result(True, "PUBLIC_ACCOUNT_FOUND", "The expected public account and its EVM address were found.", 200)
            report.update({"scope": "public_account_only", "username": USERNAME, "address": address})
            return report
    except HTTPError as error:
        return result(False, "ACCOUNT_HTTP_ERROR", "OpenSea rejected the public account request.", error.code)
    except (URLError, TimeoutError, OSError):
        return result(False, "NETWORK_ERROR", "The public account could not be reached.")
    except Exception:
        return result(False, "CHECK_FAILED", "The public account check failed.")


def main(env=None, open_request=None, output=None):
    env = os.environ if env is None else env
    output = sys.stdout if output is None else output
    report = inspect_account(env.get("OPENSEA_API_KEY"), open_request)
    print(json.dumps(report), file=output)
    if env.get("GITHUB_STEP_SUMMARY"):
        with open(env["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write("\n## Project public account\n\n")
            handle.write(f"- Result: {report['code']}\n")
            if report["ok"]:
                handle.write(f"- Username: {USERNAME}\n")
                handle.write(f"- Public address: {report['address']}\n")
            handle.write("- Wallet authentication and signing authority: not tested.\n")
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
