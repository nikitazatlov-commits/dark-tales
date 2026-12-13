"""Validate the five pinned project metadata documents before preparation."""

import json
import re
import sys
from urllib.request import HTTPRedirectHandler, Request, build_opener

PREFIX = "https://raw.githubusercontent.com/nikitazatlov-commits/dark-tales/"


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read_metadata(urls):
    if not isinstance(urls, list) or len(urls) != 5:
        raise ValueError("Five metadata URLs are required.")
    opener = build_opener(NoRedirects())
    documents = []
    for url in urls:
        if not isinstance(url, str) or not re.fullmatch(re.escape(PREFIX) + r"[a-f0-9]{40}/metadata/[a-z0-9-]+\.json", url):
            raise ValueError("Only pinned project metadata URLs are supported.")
        request = Request(url, headers={"Accept": "application/json", "User-Agent": "dark-tales-metadata-preflight/1.0"})
        with opener.open(request, timeout=20) as response:
            body = response.read(200001)
            if len(body) > 200000:
                raise ValueError("Metadata document is too large.")
            data = json.loads(body)
        if not isinstance(data, dict) or not isinstance(data.get("name"), str) or not data["name"]:
            raise ValueError("Invalid metadata name.")
        if not isinstance(data.get("image"), str) or not re.fullmatch(re.escape(PREFIX) + r"[a-f0-9]{40}/(?:assets|branding)/[a-z0-9-]+\.png", data["image"]):
            raise ValueError("Metadata image must reference a pinned original project PNG.")
        if not isinstance(data.get("description"), str) or not data["description"]:
            raise ValueError("Invalid metadata description.")
        documents.append({"url": url, "name": data["name"], "image": data["image"]})
    return documents


if __name__ == "__main__":
    try:
        print(json.dumps(read_metadata(json.load(sys.stdin))))
    except Exception:
        print(json.dumps({"error": "PINNED_METADATA_UNAVAILABLE"}))
        raise SystemExit(1)
