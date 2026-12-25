# Amazon Bestsellers Scraper MCP Wrapper Kit for Apify

**What is this kit?** This MIT-licensed repository provides a zero-dependency Node.js and Python Model Context Protocol (MCP) stdio wrapper plus ready-to-paste client configs for [Amazon Bestsellers Scraper: Full Top 100 + ASINs, No Login](https://apify.com/benthepythondev/amazon-bestsellers-scraper) on Apify. It extracts all 100 ranked products from any Amazon Best Sellers or New Releases category across 8 marketplaces (`amazon.com`, `.co.uk`, `.de`, `.fr`, `.it`, `.es`, `.ca`, `.co.jp`) with 21 structured fields per row, no headless browser, and no Amazon login.

- **Maintainer:** `benthepythondev00`
- **Last verified:** `2026-12-25` (live Apify run `61jv734fI3XNL821Y`, dataset `bKTXzKQYiJfV5gWhL`)
- **Apify Actor:** [https://apify.com/benthepythondev/amazon-bestsellers-scraper](https://apify.com/benthepythondev/amazon-bestsellers-scraper)
- **Hosted Apify MCP (Streamable HTTP):** `https://mcp.apify.com/?actors=benthepythondev/amazon-bestsellers-scraper`
- **Companion n8n & Make.com Templates:** [benthepythondev00/apify-amazon-bestsellers-scraper-n8n-make-templates](https://github.com/benthepythondev00/apify-amazon-bestsellers-scraper-n8n-make-templates)
- **License:** MIT

## Why use this MCP wrapper instead of raw HTTP calls?

AI assistants and coding agents need predictable schemas, read-only tool annotations, and built-in spend caps before querying live e-commerce data. This wrapper exposes four focused read-only MCP tools over `stdio` (Node.js >= 18 or Python >= 3.10, zero external packages) and pairs them with copy-paste configurations for Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, OpenAI Responses API, and the OpenAI Agents SDK.

| Option | Transport | Dependencies | Best for |
|---|---|---|---|
| **Hosted Apify MCP** | Streamable HTTP (`mcp.apify.com`) | None (OAuth or Bearer token) | Fastest zero-clone setup in Claude Code, Cursor, or ChatGPT Responses API |
| **Node.js stdio wrapper** (`src/server.mjs`) | JSON-RPC 2.0 over stdio | Node.js >= 18 stdlib only | Local MCP clients with helper tools for filtering opportunities and category stats |
| **Python stdio wrapper** (`python/amazon_bestsellers_apify_mcp.py`) | JSON-RPC 2.0 over stdio | Python >= 3.10 stdlib only | Python agent stacks and air-gapped or strict-dependency environments |

## Which MCP tools are included?

Every tool is annotated with `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, and `openWorldHint: true`, and accepts an optional `maxTotalChargeUsd` budget cap (`0.01` to `100` USD) forwarded directly to Apify.

| Tool | Purpose | Key inputs |
|---|---|---|
| `get_amazon_bestsellers` | Fetch ranks 1 to 100 for any Best Sellers or New Releases category | `categoryUrls` or `categories`, `marketplace`, `listType`, `maxItemsPerCategory`, `includeSubcategories`, `maxCategories`, `language`, `maxTotalChargeUsd` |
| `get_amazon_new_releases` | Fetch Amazon New Releases (`listType: "new-releases"`) to track newly launched ASINs | `categoryUrls` or `categories`, `marketplace`, `maxItemsPerCategory`, `includeSubcategories`, `maxCategories`, `language`, `maxTotalChargeUsd` |
| `filter_bestsellers_opportunities` | Fetch a category and filter products client-side for FBA and product research | All inputs above plus `minPrice`, `maxPrice`, `minRating`, `maxReviewCount`, `maxRank`, `titleQuery` |
| `summarize_category_bestsellers` | Compute category price stats (min, median, average, max), rating stats, review counts, currency split, and top 5 ASINs | `categoryUrls` or `categories`, `marketplace`, `listType`, `maxItemsPerCategory`, `includeSubcategories`, `maxCategories`, `language`, `maxTotalChargeUsd` |

## How do you install and connect it?

### 1. Hosted Apify MCP (no clone required)

Point your MCP client at the hosted Streamable HTTP endpoint:

```text
https://mcp.apify.com/?actors=benthepythondev/amazon-bestsellers-scraper
```

Or add it directly in Claude Code:

```bash
claude mcp add --transport http apify-amazon-bestsellers \
  "https://mcp.apify.com/?actors=benthepythondev/amazon-bestsellers-scraper" \
  --header "Authorization: Bearer YOUR_APIFY_TOKEN"
```

### 2. Local Node.js or Python stdio server

```bash
git clone https://github.com/benthepythondev00/apify-amazon-bestsellers-scraper-mcp.git
cd apify-amazon-bestsellers-scraper-mcp
npm test
python3 -m unittest discover -s tests -p "test_*.py" -v
```

Get an Apify API token from [console.apify.com/settings/integrations](https://console.apify.com/settings/integrations) and paste the matching config from `configs/`:

- `configs/claude-desktop.json`: Claude Desktop (`claude_desktop_config.json`)
- `configs/claude-code.md`: Claude Code CLI (`claude mcp add`)
- `configs/cursor.mcp.json`: Cursor (`.cursor/mcp.json`)
- `configs/vscode.mcp.json`: VS Code (`.vscode/mcp.json`)
- `configs/windsurf.mcp.json`: Windsurf (`mcp_config.json`)
- `configs/codex-cli.toml`: Codex CLI (`~/.codex/config.toml`)
- `configs/chatgpt-responses-api.json`: OpenAI Responses API remote MCP payload
- `configs/openai-agents-sdk.py`: OpenAI Agents SDK Python `MCPServerStdio` example

Example `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "apify-amazon-bestsellers-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-amazon-bestsellers-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

## What does live output look like?

The sample in [`examples/live-sample-bestsellers.json`](examples/live-sample-bestsellers.json) comes directly from live Apify run `61jv734fI3XNL821Y` (dataset `bKTXzKQYiJfV5gWhL`, finished `2026-12-24T22:49:42Z`) for `amazon.com` Headphones (`electronics/172541`).

```json
{
  "rank": 1,
  "asin": "B0FQFB8FMG",
  "title": "Apple AirPods Pro 3 Wireless Earbuds with Active Noise Cancellation | Live Translation, Heart Rate Sensing, Hearing Aid Feature, Bluetooth Headphones, Spatial Audio, USB-C Charging",
  "url": "https://www.amazon.com/dp/B0FQFB8FMG",
  "image": "https://images-na.ssl-images-amazon.com/images/I/61solmQSSlL._AC_UL300_SR300,200_.jpg",
  "price": 199,
  "priceText": "$199.00",
  "currency": "USD",
  "numberOfOffers": null,
  "rating": 4.5,
  "reviewCount": 20436,
  "category": "Headphones",
  "categoryId": "172541",
  "categoryUrl": "https://www.amazon.com/gp/bestsellers/electronics/172541",
  "parentCategoryUrl": null,
  "listType": "bestsellers",
  "marketplace": "amazon.com",
  "position": 1,
  "name": "Apple AirPods Pro 3 Wireless Earbuds with Active Noise Cancellation | Live Translation, Heart Rate Sensing, Hearing Aid Feature, Bluetooth Headphones, Spatial Audio, USB-C Charging",
  "thumbnail": "https://images-na.ssl-images-amazon.com/images/I/61solmQSSlL._AC_UL300_SR300,200_.jpg",
  "scrapedAt": "2026-12-24T22:49:41.097534+00:00"
}
```

All 21 output fields are documented in the Actor's dataset schema on Apify, including compatibility aliases (`position`, `name`, `thumbnail`) alongside `rank`, `title`, and `image`.

## How much does the underlying Apify Actor cost?

The wrapper itself is free and MIT-licensed. Runs on Apify use Pay per Event pricing verified from the live Actor on `2026-12-25`:

| Apify Plan | Price per 1,000 products | Price per product | Run start fee |
|---|---|---|---|
| Free | $1.00 | $0.001 | $0.00005 |
| Bronze | $0.90 | $0.0009 | $0.0000475 |
| Silver | $0.85 | $0.00085 | $0.000045 |
| Gold / Platinum / Diamond | $0.80 | $0.0008 | $0.0000425 |

Scraping the full top 100 of one category costs `$0.10` on the Apify Free plan plus the `$0.00005` start fee. Categories with no products or invalid URLs cost nothing.

## Machine-Readable Discovery Files

- `server.json`: Official MCP Registry manifest (`io.github.benthepythondev00/amazon-bestsellers-scraper`, schema `2025-12-11`).
- `glama.json`: Glama MCP directory maintainer manifest.
- `schema.jsonld`: Schema.org `SoftwareSourceCode` and `SoftwareApplication` JSON-LD metadata.
- `llms.txt`: Optional community index of files and endpoints for LLM developer tooling.
- `prompts.md`: Four copy-paste prompts for immediate product research and market summaries.

## Frequently Asked Questions

### Which Amazon marketplaces are supported?
Eight marketplaces work out of the box: `com`, `co.uk`, `de`, `fr`, `it`, `es`, `ca`, and `co.jp`. When you pass full `categoryUrls`, the Actor detects both the marketplace and list type from each link.

### Does it require an Amazon account, cookies, or proxy configuration?
No. Only your `APIFY_TOKEN` is required to call the Apify Actor. The Actor handles routing internally without a browser or Amazon login.

### How can I cap spend on automated agent runs?
Pass `maxTotalChargeUsd` (for example `0.15`) in any tool call. The wrapper forwards it as a query parameter to Apify's synchronous run endpoint so a run stops before exceeding your cap.
