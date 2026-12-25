#!/usr/bin/env node
/**
 * Zero-dependency MIT-licensed MCP stdio server for:
 * Amazon Bestsellers Scraper: Full Top 100 + ASINs, No Login on Apify.
 *
 * Actor URL: https://apify.com/benthepythondev/amazon-bestsellers-scraper
 * Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/amazon-bestsellers-scraper
 * Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~amazon-bestsellers-scraper/run-sync-get-dataset-items
 */

import readline from "node:readline";
import { fileURLToPath } from "node:url";

export const SERVER_NAME = "apify-amazon-bestsellers-scraper-mcp";
export const SERVER_VERSION = "1.0.0";
export const PROTOCOL_VERSION = "2025-06-18";
export const ACTOR_SLUG = "benthepythondev~amazon-bestsellers-scraper";
export const ACTOR_URL = "https://apify.com/benthepythondev/amazon-bestsellers-scraper";
export const HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/amazon-bestsellers-scraper";
export const APIFY_SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR_SLUG}/run-sync-get-dataset-items`;

export const DEFAULT_CATEGORY_URL =
  "https://www.amazon.com/Best-Sellers-Electronics-Headphones-Earbuds/zgbs/electronics/172541";
export const MARKETPLACES = ["com", "co.uk", "de", "fr", "it", "es", "ca", "co.jp"];
export const LIST_TYPES = ["bestsellers", "new-releases"];
export const LANGUAGES = ["local", "en"];
export const MAX_CATEGORY_INPUTS = 20;
export const MAX_ITEMS_PER_CATEGORY = 100;
export const MAX_CATEGORIES = 5000;

const TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const SHARED_PROPERTIES = {
  categoryUrls: {
    type: "array",
    items: { type: "string" },
    maxItems: MAX_CATEGORY_INPUTS,
    description:
      "Amazon Best Sellers or New Releases URLs (up to 20). Each URL decides its marketplace and list type.",
  },
  categories: {
    type: "array",
    items: { type: "string" },
    maxItems: MAX_CATEGORY_INPUTS,
    description:
      "Category slugs as shown in Amazon links (for example electronics, beauty, books, or electronics/172541). Used with marketplace and listType.",
  },
  marketplace: {
    type: "string",
    enum: MARKETPLACES,
    default: "com",
    description: "Amazon marketplace for category slugs: com, co.uk, de, fr, it, es, ca, or co.jp.",
  },
  listType: {
    type: "string",
    enum: LIST_TYPES,
    default: "bestsellers",
    description: "List type for category slugs: bestsellers or new-releases.",
  },
  maxItemsPerCategory: {
    type: "integer",
    minimum: 1,
    maximum: MAX_ITEMS_PER_CATEGORY,
    default: 100,
    description: "Number of ranked products to save per category from rank 1 (1 to 100).",
  },
  includeSubcategories: {
    type: "boolean",
    default: false,
    description: "Walk child categories linked from each category page level by level up to maxCategories.",
  },
  maxCategories: {
    type: "integer",
    minimum: 1,
    maximum: MAX_CATEGORIES,
    default: 20,
    description: "Maximum categories read in one run when includeSubcategories is true (1 to 5000).",
  },
  language: {
    type: "string",
    enum: LANGUAGES,
    default: "local",
    description: "Title language: local for the marketplace language or en for Amazon English translation.",
  },
  maxTotalChargeUsd: {
    type: "number",
    minimum: 0.01,
    maximum: 100,
    description: "Optional Apify run spend cap in USD passed as query parameter maxTotalChargeUsd.",
  },
};

export const TOOLS = [
  {
    name: "get_amazon_bestsellers",
    title: "Get Amazon Best Sellers Top 100",
    description:
      "Fetch ranks 1 to 100 from any Amazon Best Sellers or New Releases category across 8 marketplaces via benthepythondev/amazon-bestsellers-scraper on Apify. Returns 21 structured fields per product including rank, asin, title, url, price, priceText, currency, rating, reviewCount, image, and category metadata.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: { type: "object", properties: SHARED_PROPERTIES, additionalProperties: false },
  },
  {
    name: "get_amazon_new_releases",
    title: "Get Amazon New Releases Top 100",
    description:
      "Fetch newly released ranked products (listType: new-releases) for one or more Amazon category slugs or New Releases URLs across 8 marketplaces.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        categoryUrls: SHARED_PROPERTIES.categoryUrls,
        categories: SHARED_PROPERTIES.categories,
        marketplace: SHARED_PROPERTIES.marketplace,
        maxItemsPerCategory: SHARED_PROPERTIES.maxItemsPerCategory,
        includeSubcategories: SHARED_PROPERTIES.includeSubcategories,
        maxCategories: SHARED_PROPERTIES.maxCategories,
        language: SHARED_PROPERTIES.language,
        maxTotalChargeUsd: SHARED_PROPERTIES.maxTotalChargeUsd,
      },
      additionalProperties: false,
    },
  },
  {
    name: "filter_bestsellers_opportunities",
    title: "Filter Amazon Bestsellers by Price, Rating & Reviews",
    description:
      "Fetch an Amazon Best Sellers or New Releases category and filter products client-side by price range, minimum star rating, maximum review count, maximum rank, or title substring for product research.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        ...SHARED_PROPERTIES,
        minPrice: { type: "number", minimum: 0, description: "Optional minimum numeric price filter." },
        maxPrice: { type: "number", minimum: 0, description: "Optional maximum numeric price filter." },
        minRating: { type: "number", minimum: 0, maximum: 5, description: "Optional minimum star rating (0 to 5)." },
        maxReviewCount: {
          type: "integer",
          minimum: 0,
          description: "Optional upper bound on reviewCount to spot lower-competition products.",
        },
        maxRank: { type: "integer", minimum: 1, maximum: 100, description: "Optional maximum rank (1 to 100)." },
        titleQuery: {
          type: "string",
          default: "",
          description: "Optional case-insensitive substring matched against product title.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "summarize_category_bestsellers",
    title: "Summarize Amazon Category Bestsellers Market",
    description:
      "Fetch an Amazon Best Sellers or New Releases category and compute price distribution (min, median, average, max), currency breakdown, average rating, median review count, category counts, and top 5 ranked ASINs.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: { type: "object", properties: SHARED_PROPERTIES, additionalProperties: false },
  },
];

function clampInt(value, minVal, maxVal, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") throw new Error(`Expected an integer, got boolean ${JSON.stringify(value)}`);
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Expected an integer, got ${JSON.stringify(value)}`);
  const i = Math.trunc(n);
  if (i < minVal || i > maxVal) throw new Error(`Value ${i} out of range [${minVal}, ${maxVal}]`);
  return i;
}

function cleanStringList(raw, fieldName) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error(`${fieldName} must be an array of strings`);
  if (raw.length > MAX_CATEGORY_INPUTS) {
    throw new Error(`${fieldName} supports at most ${MAX_CATEGORY_INPUTS} entries per call`);
  }
  return raw.map((item) => String(item ?? "").trim()).filter(Boolean);
}

export function buildBestsellersPayload(args = {}, overrides = {}) {
  const categoryUrls = cleanStringList(args.categoryUrls, "categoryUrls");
  const categories = cleanStringList(args.categories, "categories");

  const marketplace = String(args.marketplace ?? "com").trim();
  if (!MARKETPLACES.includes(marketplace)) {
    throw new Error(`marketplace must be one of: ${MARKETPLACES.join(", ")}`);
  }
  const listType = String(overrides.listType ?? args.listType ?? "bestsellers").trim();
  if (!LIST_TYPES.includes(listType)) {
    throw new Error(`listType must be one of: ${LIST_TYPES.join(", ")}`);
  }
  const language = String(args.language ?? "local").trim();
  if (!LANGUAGES.includes(language)) {
    throw new Error(`language must be one of: ${LANGUAGES.join(", ")}`);
  }

  const payload = {
    marketplace,
    listType,
    maxItemsPerCategory: clampInt(args.maxItemsPerCategory, 1, MAX_ITEMS_PER_CATEGORY, 100),
    includeSubcategories: Boolean(args.includeSubcategories ?? false),
    maxCategories: clampInt(args.maxCategories, 1, MAX_CATEGORIES, 20),
    language,
  };

  if (categoryUrls.length > 0) {
    payload.categoryUrls = categoryUrls;
  } else if (categories.length > 0) {
    payload.categories = categories;
  } else {
    payload.categoryUrls = [DEFAULT_CATEGORY_URL];
  }

  return payload;
}

export function buildApifyUrl(maxTotalChargeUsd) {
  const params = new URLSearchParams({ clean: "true", format: "json" });
  if (maxTotalChargeUsd !== undefined && maxTotalChargeUsd !== null && maxTotalChargeUsd !== "") {
    const cap = Number(maxTotalChargeUsd);
    if (!Number.isFinite(cap) || cap < 0.01 || cap > 100) {
      throw new Error("maxTotalChargeUsd must be between 0.01 and 100");
    }
    params.set("maxTotalChargeUsd", String(cap));
  }
  return `${APIFY_SYNC_URL}?${params.toString()}`;
}

export async function callApifyActor(payload, options = {}) {
  const token = (options.token ?? process.env.APIFY_TOKEN ?? "").trim();
  if (!token) {
    throw new Error(
      "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
    );
  }
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const url = buildApifyUrl(options.maxTotalChargeUsd);
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Apify API error HTTP ${response.status}: ${text.slice(0, 300)}`);
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("Unexpected Apify dataset response: expected JSON array");
  return parsed.filter((row) => row && typeof row === "object" && (row.asin || row.url));
}

export function filterOpportunities(rows, args = {}) {
  const minPrice = args.minPrice !== undefined && args.minPrice !== null ? Number(args.minPrice) : null;
  const maxPrice = args.maxPrice !== undefined && args.maxPrice !== null ? Number(args.maxPrice) : null;
  const minRating = args.minRating !== undefined && args.minRating !== null ? Number(args.minRating) : null;
  const maxReviewCount =
    args.maxReviewCount !== undefined && args.maxReviewCount !== null ? Number(args.maxReviewCount) : null;
  const maxRank = args.maxRank !== undefined && args.maxRank !== null ? Number(args.maxRank) : null;
  const titleQuery = String(args.titleQuery ?? "").trim().toLowerCase();

  return rows.filter((row) => {
    const price = typeof row.price === "number" ? row.price : null;
    const rating = typeof row.rating === "number" ? row.rating : null;
    const reviews = typeof row.reviewCount === "number" ? row.reviewCount : null;
    const rank = typeof row.rank === "number" ? row.rank : typeof row.position === "number" ? row.position : null;

    if (minPrice !== null && (price === null || price < minPrice)) return false;
    if (maxPrice !== null && (price === null || price > maxPrice)) return false;
    if (minRating !== null && (rating === null || rating < minRating)) return false;
    if (maxReviewCount !== null && (reviews === null || reviews > maxReviewCount)) return false;
    if (maxRank !== null && (rank === null || rank > maxRank)) return false;
    if (titleQuery && !String(row.title ?? row.name ?? "").toLowerCase().includes(titleQuery)) return false;
    return true;
  });
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2)) : sorted[mid];
}

export function summarizeCategory(rows, query = {}) {
  const prices = [];
  const ratings = [];
  const reviews = [];
  const currencies = new Map();
  const categories = new Map();

  for (const row of rows) {
    if (typeof row.price === "number" && Number.isFinite(row.price)) prices.push(row.price);
    if (typeof row.rating === "number" && Number.isFinite(row.rating)) ratings.push(row.rating);
    if (typeof row.reviewCount === "number" && Number.isFinite(row.reviewCount)) reviews.push(row.reviewCount);
    const cur = String(row.currency ?? "UNKNOWN").trim() || "UNKNOWN";
    currencies.set(cur, (currencies.get(cur) ?? 0) + 1);
    const catKey = `${row.marketplace ?? "amazon.com"} | ${row.category ?? row.categoryId ?? "Unknown"}`;
    categories.set(catKey, (categories.get(catKey) ?? 0) + 1);
  }

  const avg = (arr) => (arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null);
  const sortedByRank = [...rows].sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999));

  return {
    actor: ACTOR_URL,
    query,
    totalProducts: rows.length,
    pricedProducts: prices.length,
    priceStats: prices.length
      ? {
          min: Math.min(...prices),
          median: median(prices),
          average: avg(prices),
          max: Math.max(...prices),
        }
      : null,
    ratingStats: ratings.length
      ? {
          average: avg(ratings),
          median: median(ratings),
          ratedProducts: ratings.length,
        }
      : null,
    reviewStats: reviews.length
      ? {
          median: median(reviews),
          average: avg(reviews),
          total: reviews.reduce((a, b) => a + b, 0),
        }
      : null,
    currencies: Object.fromEntries(currencies.entries()),
    categories: Object.fromEntries(categories.entries()),
    topProducts: sortedByRank.slice(0, 5).map((r) => ({
      rank: r.rank,
      asin: r.asin,
      title: r.title,
      price: r.price,
      priceText: r.priceText,
      currency: r.currency,
      rating: r.rating,
      reviewCount: r.reviewCount,
      category: r.category,
      marketplace: r.marketplace,
      url: r.url,
    })),
  };
}

export async function handleToolCall(name, args = {}, options = {}) {
  if (name === "get_amazon_bestsellers") {
    const payload = buildBestsellersPayload(args);
    const products = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: products.length, products };
  }
  if (name === "get_amazon_new_releases") {
    const payload = buildBestsellersPayload(args, { listType: "new-releases" });
    const products = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: products.length, products };
  }
  if (name === "filter_bestsellers_opportunities") {
    const payload = buildBestsellersPayload(args);
    const raw = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    const matched = filterOpportunities(raw, args);
    return {
      actor: ACTOR_URL,
      query: payload,
      totalFetched: raw.length,
      matchedCount: matched.length,
      products: matched,
    };
  }
  if (name === "summarize_category_bestsellers") {
    const payload = buildBestsellersPayload(args);
    const raw = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return summarizeCategory(raw, payload);
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleRpcMessage(msg, options = {}) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" } };
  }
  if (msg.id === undefined) return null;
  try {
    if (msg.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        },
      };
    }
    if (msg.method === "ping") return { jsonrpc: "2.0", id: msg.id, result: {} };
    if (msg.method === "tools/list") return { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
    if (msg.method === "tools/call") {
      const data = await handleToolCall(msg.params?.name, msg.params?.arguments ?? {}, options);
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        },
      };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
  } catch (err) {
    if (msg.method === "tools/call") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true },
      };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: err.message } };
  }
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"
      );
      return;
    }
    const response = await handleRpcMessage(parsed);
    if (response !== null) process.stdout.write(JSON.stringify(response) + "\n");
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startStdioServer();
}
