"""Connect OpenAI Agents SDK to the local Amazon Bestsellers Scraper MCP stdio server."""
import asyncio
import os
from agents import Agent, Runner
from agents.mcp import MCPServerStdio


async def main() -> None:
    token = os.environ["APIFY_TOKEN"]
    async with MCPServerStdio(
        params={
            "command": "node",
            "args": ["/ABSOLUTE/PATH/TO/apify-amazon-bestsellers-scraper-mcp/src/server.mjs"],
            "env": {"APIFY_TOKEN": token},
        }
    ) as server:
        agent = Agent(
            name="Amazon Market Analyst",
            instructions="Use the Amazon Bestsellers MCP tools to inspect top 100 category ranks, ASINs, prices, and review counts.",
            mcp_servers=[server],
        )
        result = await Runner.run(
            agent,
            "Summarize the top 20 Best Sellers in electronics/172541 on amazon.com and list the top 5 ASINs with price and rating.",
        )
        print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
