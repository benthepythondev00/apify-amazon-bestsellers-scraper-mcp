import json
import pathlib
import sys
import unittest

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "python"))

import amazon_bestsellers_apify_mcp as mcp  # noqa: E402

SAMPLE_PATH = REPO_ROOT / "examples" / "live-sample-bestsellers.json"


class TestAmazonBestsellersPythonMcp(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.sample_rows = json.loads(SAMPLE_PATH.read_text(encoding="utf-8"))

    def test_sample_dataset_shape(self) -> None:
        self.assertEqual(len(self.sample_rows), 5)
        self.assertEqual(self.sample_rows[0]["asin"], "B0FQFB8FMG")
        self.assertEqual(self.sample_rows[0]["rank"], 1)
        self.assertEqual(self.sample_rows[0]["currency"], "USD")
        self.assertEqual(self.sample_rows[0]["marketplace"], "amazon.com")

    def test_initialize_and_tools_list(self) -> None:
        init = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
        self.assertEqual(init["result"]["serverInfo"]["name"], mcp.SERVER_NAME)
        listed = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        names = [t["name"] for t in listed["result"]["tools"]]
        self.assertEqual(
            names,
            [
                "get_amazon_bestsellers",
                "get_amazon_new_releases",
                "filter_bestsellers_opportunities",
                "summarize_category_bestsellers",
            ],
        )

    def test_payload_validation(self) -> None:
        payload = mcp.build_bestsellers_payload({"categories": ["electronics"], "marketplace": "de", "maxItemsPerCategory": 25})
        self.assertEqual(payload["categories"], ["electronics"])
        self.assertEqual(payload["marketplace"], "de")
        self.assertEqual(payload["listType"], "bestsellers")
        self.assertEqual(payload["maxItemsPerCategory"], 25)
        with self.assertRaises(ValueError):
            mcp.build_bestsellers_payload({"marketplace": "unknown"})
        with self.assertRaises(ValueError):
            mcp.build_bestsellers_payload({"maxItemsPerCategory": 200})

    def test_summarize_and_filter_tool_calls(self) -> None:
        calls = []

        def fake_post(url: str, headers: dict[str, str], body: bytes) -> tuple[int, str]:
            calls.append((url, headers, json.loads(body.decode("utf-8"))))
            return 200, json.dumps(self.sample_rows)

        resp = mcp.handle_rpc_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "summarize_category_bestsellers",
                    "arguments": {"categories": ["electronics/172541"], "maxTotalChargeUsd": 0.15},
                },
            },
            token="test-token",
            http_post=fake_post,
        )
        self.assertFalse(resp["result"]["isError"])
        data = resp["result"]["structuredContent"]
        self.assertEqual(data["totalProducts"], 5)
        self.assertEqual(data["priceStats"]["median"], 99.99)
        self.assertIn("maxTotalChargeUsd=0.15", calls[0][0])

        filtered = mcp.handle_tool_call(
            "filter_bestsellers_opportunities",
            {"categories": ["electronics/172541"], "minPrice": 40, "maxPrice": 120, "maxReviewCount": 5000},
            token="test-token",
            http_post=fake_post,
        )
        self.assertEqual(filtered["matchedCount"], 1)
        self.assertEqual(filtered["products"][0]["asin"], "B0HJB69GJL")

        new_rel = mcp.handle_tool_call(
            "get_amazon_new_releases",
            {"categories": ["beauty"], "marketplace": "co.uk"},
            token="test-token",
            http_post=fake_post,
        )
        self.assertEqual(new_rel["query"]["listType"], "new-releases")
        self.assertEqual(new_rel["query"]["marketplace"], "co.uk")

    def test_manifests_and_hygiene(self) -> None:
        server_json = json.loads((REPO_ROOT / "server.json").read_text(encoding="utf-8"))
        self.assertEqual(server_json["name"], "io.github.benthepythondev00/amazon-bestsellers-scraper")
        self.assertEqual(server_json["websiteUrl"], mcp.ACTOR_URL)
        schema = json.loads((REPO_ROOT / "schema.jsonld").read_text(encoding="utf-8"))
        self.assertEqual(schema["@context"], "https://schema.org")
        self.assertEqual(schema["@graph"][0]["@type"], "SoftwareSourceCode")
        glama = json.loads((REPO_ROOT / "glama.json").read_text(encoding="utf-8"))
        self.assertIn("benthepythondev00", glama["maintainers"])


if __name__ == "__main__":
    unittest.main()
