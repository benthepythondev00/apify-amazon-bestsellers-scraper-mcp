# Copy-Paste Prompts for Amazon Bestsellers Scraper MCP

Use these prompts in Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, or Codex once the MCP server is connected.

## 1. Pull the Top 20 Best Sellers in a Category
> Use `get_amazon_bestsellers` for category slug `electronics/172541` on `amazon.com` with `maxItemsPerCategory: 20`. Return a Markdown table of rank, ASIN, title, priceText, rating, reviewCount, and clean `/dp/` URL.

## 2. Spot Breakout Amazon New Releases
> Use `get_amazon_new_releases` on `marketplace: "com"` for categories `["beauty", "kitchen"]` with `maxItemsPerCategory: 25` and `maxTotalChargeUsd: 0.10`. Highlight the top 10 highest-rated new releases.

## 3. Find Low-Competition Product Research Opportunities
> Call `filter_bestsellers_opportunities` on `https://www.amazon.com/Best-Sellers-Electronics-Headphones-Earbuds/zgbs/electronics/172541` with `minPrice: 25`, `maxPrice: 150`, `minRating: 4.4`, and `maxReviewCount: 5000`. List every matching ASIN with its rank and price.

## 4. Summarize Category Price Bands and Leaders
> Run `summarize_category_bestsellers` on `https://www.amazon.de/gp/bestsellers/kitchen` with `maxItemsPerCategory: 100`. Report the min, median, average, and max price in EUR, average star rating, median review count, and the top 5 ranked ASINs.
