import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  ACTOR_URL,
  DEFAULT_CATEGORY_URL,
  PROTOCOL_VERSION,
  SERVER_NAME,
  TOOLS,
  buildApifyUrl,
  buildBestsellersPayload,
  filterOpportunities,
  handleRpcMessage,
  summarizeCategory,
} from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_PATH = path.resolve(__dirname, "../examples/live-sample-bestsellers.json");
const SAMPLE_ROWS = JSON.parse(fs.readFileSync(SAMPLE_PATH, "utf-8"));

function mockFetch(rows = SAMPLE_ROWS) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(rows),
    };
  };
  return { fetchImpl, calls };
}

test("initialize and tools/list return four read-only tools", async () => {
  const init = await handleRpcMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion, PROTOCOL_VERSION);
  assert.equal(init.result.serverInfo.name, SERVER_NAME);

  const listed = await handleRpcMessage({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  assert.equal(listed.result.tools.length, 4);
  assert.deepEqual(
    listed.result.tools.map((t) => t.name),
    [
      "get_amazon_bestsellers",
      "get_amazon_new_releases",
      "filter_bestsellers_opportunities",
      "summarize_category_bestsellers",
    ]
  );
  for (const tool of TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
  }
});

test("buildBestsellersPayload validates defaults, slugs, and bounds", () => {
  const fallback = buildBestsellersPayload({});
  assert.deepEqual(fallback.categoryUrls, [DEFAULT_CATEGORY_URL]);
  assert.equal(fallback.marketplace, "com");
  assert.equal(fallback.listType, "bestsellers");
  assert.equal(fallback.maxItemsPerCategory, 100);

  const slugPayload = buildBestsellersPayload(
    { categories: ["ce-de", "kitchen"], marketplace: "de", maxItemsPerCategory: 50, includeSubcategories: true },
    { listType: "new-releases" }
  );
  assert.deepEqual(slugPayload.categories, ["ce-de", "kitchen"]);
  assert.equal(slugPayload.marketplace, "de");
  assert.equal(slugPayload.listType, "new-releases");
  assert.equal(slugPayload.maxItemsPerCategory, 50);
  assert.equal(slugPayload.includeSubcategories, true);

  assert.throws(() => buildBestsellersPayload({ marketplace: "invalid" }), /marketplace/);
  assert.throws(() => buildBestsellersPayload({ maxItemsPerCategory: 101 }), /out of range/);
  assert.match(buildApifyUrl(0.25), /maxTotalChargeUsd=0\.25/);
});

test("filter_bestsellers_opportunities filters live sample by price, rating, and reviews", async () => {
  const { fetchImpl, calls } = mockFetch();
  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "filter_bestsellers_opportunities",
        arguments: {
          categories: ["electronics/172541"],
          minPrice: 40,
          maxPrice: 120,
          minRating: 4.5,
          maxReviewCount: 5000,
          maxTotalChargeUsd: 0.15,
        },
      },
    },
    { token: "test-token", fetchImpl }
  );
  assert.equal(resp.result.isError, false);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /maxTotalChargeUsd=0\.15/);
  assert.equal(resp.result.structuredContent.matchedCount, 1);
  assert.equal(resp.result.structuredContent.products[0].asin, "B0HJB69GJL");
  assert.equal(filterOpportunities(SAMPLE_ROWS, { titleQuery: "anker" }).length, 1);
});

test("summarize_category_bestsellers aggregates live Headphones sample", () => {
  const summary = summarizeCategory(SAMPLE_ROWS, { categories: ["electronics/172541"] });
  assert.equal(summary.actor, ACTOR_URL);
  assert.equal(summary.totalProducts, 5);
  assert.equal(summary.priceStats.min, 15);
  assert.equal(summary.priceStats.max, 199);
  assert.equal(summary.priceStats.median, 99.99);
  assert.equal(summary.currencies.USD, 5);
  assert.equal(summary.topProducts[0].asin, "B0FQFB8FMG");
});

test("tools/call returns isError when APIFY_TOKEN is missing", async () => {
  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "get_amazon_bestsellers", arguments: { categories: ["electronics"] } },
    },
    { token: "" }
  );
  assert.equal(resp.result.isError, true);
  assert.match(resp.result.content[0].text, /APIFY_TOKEN/);
});
