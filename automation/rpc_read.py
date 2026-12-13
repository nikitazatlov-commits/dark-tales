"""Fixed-endpoint Polygon RPC helper. Signing and broadcast methods are rejected."""

import json
import sys
from urllib.request import HTTPRedirectHandler, Request, build_opener

RPC_URL = "https://polygon-bor-rpc.publicnode.com"
ALLOWED_METHODS = frozenset({
    "eth_chainId", "eth_getBalance", "eth_getTransactionCount", "eth_gasPrice",
    "eth_getBlockByNumber", "eth_estimateGas", "eth_getCode", "eth_call",
})


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def rpc_read(calls, open_request=None):
    if not isinstance(calls, list) or not 1 <= len(calls) <= 12:
        raise ValueError("Invalid RPC batch.")
    for call in calls:
        if not isinstance(call, dict) or call.get("method") not in ALLOWED_METHODS:
            raise ValueError("Only allowlisted read and simulation methods are supported.")
        if call.get("jsonrpc") != "2.0" or not isinstance(call.get("params"), list):
            raise ValueError("Invalid RPC request.")
    request = Request(RPC_URL, data=json.dumps(calls).encode(), method="POST", headers={
        "Content-Type": "application/json", "User-Agent": "dark-tales-read-only-preflight/1.0",
    })
    opener = open_request or build_opener(NoRedirects()).open
    with opener(request, timeout=20) as response:
        data = json.loads(response.read(2 * 1024 * 1024))
    if not isinstance(data, list):
        raise ValueError("Expected an RPC batch response.")
    return data


if __name__ == "__main__":
    try:
        print(json.dumps(rpc_read(json.load(sys.stdin))))
    except Exception:
        print(json.dumps({"error": "READ_ONLY_RPC_FAILED"}))
        raise SystemExit(1)
