#!/usr/bin/env python3
"""Zero-dependency MIT-licensed Python MCP stdio server for Amazon Bestsellers Scraper on Apify.

Actor URL: https://apify.com/benthepythondev/amazon-bestsellers-scraper
Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/amazon-bestsellers-scraper
Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~amazon-bestsellers-scraper/run-sync-get-dataset-items
"""
from __future__ import annotations

import json
import os
import statistics
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

SERVER_NAME = "apify-amazon-bestsellers-scraper-mcp"
SERVER_VERSION = "1.0.0"
PROTOCOL_VERSION = "2025-06-18"
ACTOR_SLUG = "benthepythondev~amazon-bestsellers-scraper"
ACTOR_URL = "https://apify.com/benthepythondev/amazon-bestsellers-scraper"
HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/amazon-bestsellers-scraper"
APIFY_SYNC_URL = f"https://api.apify.com/v2/acts/{ACTOR_SLUG}/run-sync-get-dataset-items"

DEFAULT_CATEGORY_URL = "https://www.amazon.com/Best-Sellers-Electronics-Headphones-Earbuds/zgbs/electronics/172541"
MARKETPLACES = ("com", "co.uk", "de", "fr", "it", "es", "ca", "co.jp")
LIST_TYPES = ("bestsellers", "new-releases")
LANGUAGES = ("local", "en")
MAX_CATEGORY_INPUTS = 20
MAX_ITEMS_PER_CATEGORY = 100
MAX_CATEGORIES = 5000

TOOL_ANNOTATIONS = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": True,
}

SHARED_PROPERTIES: dict[str, Any] = {
    "categoryUrls": {
        "type": "array",
        "items": {"type": "string"},
        "maxItems": MAX_CATEGORY_INPUTS,
        "description": "Amazon Best Sellers or New Releases URLs (up to 20).",
    },
    "categories": {
        "type": "array",
        "items": {"type": "string"},
        "maxItems": MAX_CATEGORY_INPUTS,
        "description": "Category slugs as shown in Amazon links (for example electronics, beauty, books, or electronics/172541).",
    },
    "marketplace": {"type": "string", "enum": list(MARKETPLACES), "default": "com"},
    "listType": {"type": "string", "enum": list(LIST_TYPES), "default": "bestsellers"},
    "maxItemsPerCategory": {"type": "integer", "minimum": 1, "maximum": MAX_ITEMS_PER_CATEGORY, "default": 100},
    "includeSubcategories": {"type": "boolean", "default": False},
    "maxCategories": {"type": "integer", "minimum": 1, "maximum": MAX_CATEGORIES, "default": 20},
    "language": {"type": "string", "enum": list(LANGUAGES), "default": "local"},
    "maxTotalChargeUsd": {"type": "number", "minimum": 0.01, "maximum": 100},
}

TOOLS = [
    {
        "name": "get_amazon_bestsellers",
        "title": "Get Amazon Best Sellers Top 100",
        "description": "Fetch ranks 1 to 100 from any Amazon Best Sellers or New Releases category across 8 marketplaces via Apify.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {"type": "object", "properties": SHARED_PROPERTIES, "additionalProperties": False},
    },
    {
        "name": "get_amazon_new_releases",
        "title": "Get Amazon New Releases Top 100",
        "description": "Fetch newly released ranked products (listType: new-releases) for Amazon category slugs or URLs across 8 marketplaces.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {k: v for k, v in SHARED_PROPERTIES.items() if k != "listType"},
            "additionalProperties": False,
        },
    },
    {
        "name": "filter_bestsellers_opportunities",
        "title": "Filter Amazon Bestsellers by Price, Rating & Reviews",
        "description": "Fetch a category and filter products by price range, minimum rating, maximum review count, maximum rank, or title substring.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                **SHARED_PROPERTIES,
                "minPrice": {"type": "number", "minimum": 0},
                "maxPrice": {"type": "number", "minimum": 0},
                "minRating": {"type": "number", "minimum": 0, "maximum": 5},
                "maxReviewCount": {"type": "integer", "minimum": 0},
                "maxRank": {"type": "integer", "minimum": 1, "maximum": 100},
                "titleQuery": {"type": "string", "default": ""},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "summarize_category_bestsellers",
        "title": "Summarize Amazon Category Bestsellers Market",
        "description": "Aggregate price stats, rating stats, review counts, currency breakdown, and top 5 ranked ASINs for a category.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {"type": "object", "properties": SHARED_PROPERTIES, "additionalProperties": False},
    },
]


def _clamp_int(value: Any, min_val: int, max_val: int, fallback: int) -> int:
    if value is None or value == "":
        return fallback
    if isinstance(value, bool):
        raise ValueError(f"Expected integer, got boolean {value!r}")
    iv = int(value)
    if iv < min_val or iv > max_val:
        raise ValueError(f"Value {iv} out of range [{min_val}, {max_val}]")
    return iv


def _clean_string_list(raw: Any, field_name: str) -> list[str]:
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise ValueError(f"{field_name} must be a list of strings")
    if len(raw) > MAX_CATEGORY_INPUTS:
        raise ValueError(f"{field_name} supports at most {MAX_CATEGORY_INPUTS} entries per call")
    return [str(item).strip() for item in raw if str(item).strip()]


def build_bestsellers_payload(
    args: dict[str, Any] | None = None,
    *,
    list_type_override: str | None = None,
) -> dict[str, Any]:
    args = args or {}
    category_urls = _clean_string_list(args.get("categoryUrls"), "categoryUrls")
    categories = _clean_string_list(args.get("categories"), "categories")

    marketplace = str(args.get("marketplace") or "com").strip()
    if marketplace not in MARKETPLACES:
        raise ValueError(f"marketplace must be one of: {', '.join(MARKETPLACES)}")
    list_type = str(list_type_override or args.get("listType") or "bestsellers").strip()
    if list_type not in LIST_TYPES:
        raise ValueError(f"listType must be one of: {', '.join(LIST_TYPES)}")
    language = str(args.get("language") or "local").strip()
    if language not in LANGUAGES:
        raise ValueError(f"language must be one of: {', '.join(LANGUAGES)}")

    payload: dict[str, Any] = {
        "marketplace": marketplace,
        "listType": list_type,
        "maxItemsPerCategory": _clamp_int(args.get("maxItemsPerCategory"), 1, MAX_ITEMS_PER_CATEGORY, 100),
        "includeSubcategories": bool(args.get("includeSubcategories", False)),
        "maxCategories": _clamp_int(args.get("maxCategories"), 1, MAX_CATEGORIES, 20),
        "language": language,
    }
    if category_urls:
        payload["categoryUrls"] = category_urls
    elif categories:
        payload["categories"] = categories
    else:
        payload["categoryUrls"] = [DEFAULT_CATEGORY_URL]
    return payload


def build_apify_url(max_total_charge_usd: Any = None) -> str:
    params = {"clean": "true", "format": "json"}
    if max_total_charge_usd is not None and max_total_charge_usd != "":
        cap = float(max_total_charge_usd)
        if cap < 0.01 or cap > 100:
            raise ValueError("maxTotalChargeUsd must be between 0.01 and 100")
        params["maxTotalChargeUsd"] = str(cap)
    return f"{APIFY_SYNC_URL}?{urllib.parse.urlencode(params)}"


def call_apify_actor(
    payload: dict[str, Any],
    *,
    token: str | None = None,
    max_total_charge_usd: Any = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> list[dict[str, Any]]:
    tok = (token if token is not None else os.environ.get("APIFY_TOKEN", "")).strip()
    if not tok:
        raise RuntimeError(
            "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
        )
    url = build_apify_url(max_total_charge_usd)
    headers = {"Authorization": f"Bearer {tok}", "Content-Type": "application/json", "Accept": "application/json"}
    body = json.dumps(payload).encode("utf-8")
    if http_post is not None:
        status, text = http_post(url, headers, body)
    else:
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                status, text = resp.status, resp.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            status, text = exc.code, exc.read().decode("utf-8", errors="replace")
    if status < 200 or status >= 300:
        raise RuntimeError(f"Apify API error HTTP {status}: {text[:300]}")
    parsed = json.loads(text)
    if not isinstance(parsed, list):
        raise RuntimeError("Unexpected Apify dataset response: expected JSON array")
    return [row for row in parsed if isinstance(row, dict) and (row.get("asin") or row.get("url"))]


def filter_opportunities(rows: list[dict[str, Any]], args: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    args = args or {}
    min_price = float(args["minPrice"]) if args.get("minPrice") is not None else None
    max_price = float(args["maxPrice"]) if args.get("maxPrice") is not None else None
    min_rating = float(args["minRating"]) if args.get("minRating") is not None else None
    max_reviews = int(args["maxReviewCount"]) if args.get("maxReviewCount") is not None else None
    max_rank = int(args["maxRank"]) if args.get("maxRank") is not None else None
    title_query = str(args.get("titleQuery") or "").strip().lower()

    matched = []
    for row in rows:
        price = row.get("price") if isinstance(row.get("price"), (int, float)) else None
        rating = row.get("rating") if isinstance(row.get("rating"), (int, float)) else None
        reviews = row.get("reviewCount") if isinstance(row.get("reviewCount"), int) else None
        rank = row.get("rank") if isinstance(row.get("rank"), int) else row.get("position")

        if min_price is not None and (price is None or price < min_price):
            continue
        if max_price is not None and (price is None or price > max_price):
            continue
        if min_rating is not None and (rating is None or rating < min_rating):
            continue
        if max_reviews is not None and (reviews is None or reviews > max_reviews):
            continue
        if max_rank is not None and (rank is None or rank > max_rank):
            continue
        if title_query and title_query not in str(row.get("title") or row.get("name") or "").lower():
            continue
        matched.append(row)
    return matched


def summarize_category(rows: list[dict[str, Any]], query: dict[str, Any] | None = None) -> dict[str, Any]:
    prices = [float(r["price"]) for r in rows if isinstance(r.get("price"), (int, float))]
    ratings = [float(r["rating"]) for r in rows if isinstance(r.get("rating"), (int, float))]
    reviews = [int(r["reviewCount"]) for r in rows if isinstance(r.get("reviewCount"), int)]
    currencies: dict[str, int] = {}
    categories: dict[str, int] = {}

    for row in rows:
        cur = str(row.get("currency") or "UNKNOWN").strip() or "UNKNOWN"
        currencies[cur] = currencies.get(cur, 0) + 1
        cat_key = f"{row.get('marketplace') or 'amazon.com'} | {row.get('category') or row.get('categoryId') or 'Unknown'}"
        categories[cat_key] = categories.get(cat_key, 0) + 1

    sorted_rows = sorted(rows, key=lambda r: r.get("rank") if isinstance(r.get("rank"), int) else 9999)
    return {
        "actor": ACTOR_URL,
        "query": query or {},
        "totalProducts": len(rows),
        "pricedProducts": len(prices),
        "priceStats": {
            "min": min(prices),
            "median": round(statistics.median(prices), 2),
            "average": round(sum(prices) / len(prices), 2),
            "max": max(prices),
        }
        if prices
        else None,
        "ratingStats": {
            "average": round(sum(ratings) / len(ratings), 2),
            "median": round(statistics.median(ratings), 2),
            "ratedProducts": len(ratings),
        }
        if ratings
        else None,
        "reviewStats": {
            "median": round(statistics.median(reviews), 2),
            "average": round(sum(reviews) / len(reviews), 2),
            "total": sum(reviews),
        }
        if reviews
        else None,
        "currencies": currencies,
        "categories": categories,
        "topProducts": [
            {
                "rank": r.get("rank"),
                "asin": r.get("asin"),
                "title": r.get("title"),
                "price": r.get("price"),
                "priceText": r.get("priceText"),
                "currency": r.get("currency"),
                "rating": r.get("rating"),
                "reviewCount": r.get("reviewCount"),
                "category": r.get("category"),
                "marketplace": r.get("marketplace"),
                "url": r.get("url"),
            }
            for r in sorted_rows[:5]
        ],
    }


def handle_tool_call(
    name: str,
    args: dict[str, Any] | None = None,
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any]:
    args = args or {}
    if name == "get_amazon_bestsellers":
        payload = build_bestsellers_payload(args)
        products = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(products), "products": products}
    if name == "get_amazon_new_releases":
        payload = build_bestsellers_payload(args, list_type_override="new-releases")
        products = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(products), "products": products}
    if name == "filter_bestsellers_opportunities":
        payload = build_bestsellers_payload(args)
        raw = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        matched = filter_opportunities(raw, args)
        return {"actor": ACTOR_URL, "query": payload, "totalFetched": len(raw), "matchedCount": len(matched), "products": matched}
    if name == "summarize_category_bestsellers":
        payload = build_bestsellers_payload(args)
        raw = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return summarize_category(raw, payload)
    raise ValueError(f"Unknown tool: {name}")


def handle_rpc_message(
    msg: dict[str, Any],
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any] | None:
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return {
            "jsonrpc": "2.0",
            "id": msg.get("id") if isinstance(msg, dict) else None,
            "error": {"code": -32600, "message": "Invalid JSON-RPC 2.0 request"},
        }
    if "id" not in msg:
        return None
    req_id, method = msg["id"], msg["method"]
    try:
        if method == "initialize":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": PROTOCOL_VERSION,
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                },
            }
        if method == "ping":
            return {"jsonrpc": "2.0", "id": req_id, "result": {}}
        if method == "tools/list":
            return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}
        if method == "tools/call":
            params = msg.get("params") or {}
            data = handle_tool_call(params.get("name", ""), params.get("arguments") or {}, token=token, http_post=http_post)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(data, indent=2)}],
                    "structuredContent": data,
                    "isError": False,
                },
            }
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}
    except Exception as exc:
        if method == "tools/call":
            return {"jsonrpc": "2.0", "id": req_id, "result": {"content": [{"type": "text", "text": f"Error: {exc}"}], "isError": True}}
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32603, "message": str(exc)}}


def main() -> int:
    for line in sys.stdin:
        trimmed = line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except json.JSONDecodeError:
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}) + "\n")
            sys.stdout.flush()
            continue
        resp = handle_rpc_message(parsed)
        if resp is not None:
            sys.stdout.write(json.dumps(resp) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
