from __future__ import annotations

import httpx

SHA1_SUFFIX_LENGTH = 35

# Add-Padding asks HIBP to include fake zero-count entries, so the response size
# does not reveal how many real hashes share the prefix.
HIBP_HEADERS = {
    "User-Agent": "portfolio-pwned-checker/1.0",
    "Add-Padding": "true",
}


def parse_range_body(text: str) -> dict[str, int]:
    """Parse an HIBP range response of ``SUFFIX:COUNT`` lines into a suffix map.

    Zero-count padding entries are kept; malformed lines are skipped.
    """

    suffixes: dict[str, int] = {}
    for line in text.splitlines():
        suffix, separator, count = line.partition(":")
        suffix = suffix.strip().upper()
        if not separator or len(suffix) != SHA1_SUFFIX_LENGTH:
            continue
        try:
            suffixes[suffix] = int(count.strip())
        except ValueError:
            continue
    return suffixes


async def fetch_range(client: httpx.AsyncClient, hibp_base: str, prefix: str) -> dict[str, int]:
    """Fetch breach counts for every SHA-1 suffix sharing a 5-character prefix.

    Raises:
        httpx.HTTPError: If the HIBP request fails or returns an error status.
    """

    response = await client.get(f"{hibp_base}/range/{prefix.upper()}", headers=HIBP_HEADERS)
    response.raise_for_status()
    return parse_range_body(response.text)
