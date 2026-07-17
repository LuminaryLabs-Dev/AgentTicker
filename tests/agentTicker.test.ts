import { once } from "node:events";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildConsensus,
  formatPrice,
  parseAssetReference,
  type ProviderQuote
} from "../src/agentTicker.js";
import { createApp } from "../src/server.js";

const servers: ReturnType<typeof createServer>[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        })
    )
  );
});

describe("AgentTicker", () => {
  it("normalizes symbols and chain-qualified contracts", () => {
    expect(parseAssetReference("btc")?.canonical).toBe("symbol:BTC");
    expect(
      parseAssetReference("base:0x000000000000000000000000000000000000dEaD")?.canonical
    ).toBe("base:0x000000000000000000000000000000000000dead");
    expect(parseAssetReference("UNKNOWN")).toBeUndefined();
  });

  it("builds median consensus with deterministic decimal prices", () => {
    const asset = parseAssetReference("BTC")!;
    const now = Date.parse("2026-07-17T12:00:00.000Z");
    const quotes: ProviderQuote[] = [
      { provider: "coingecko", priceUsd: 100, observedAt: now - 1000, timestampBasis: "provider" },
      { provider: "pyth", priceUsd: 100.1, observedAt: now - 500, timestampBasis: "provider" },
      { provider: "dexscreener", priceUsd: 99.95, observedAt: now, timestampBasis: "received" }
    ];
    const item = buildConsensus(asset, quotes, now, 30_000);
    expect(item.status).toBe("ok");
    if (item.status === "ok") {
      expect(item.priceUsd).toBe("100");
      expect(item.confidence).toBe("high");
      expect(item.sourceCount).toBe(3);
    }
    expect(formatPrice(0.00001234)).toBe("0.00001234");
  });

  it("returns compact ordered data without packet persistence", async () => {
    const before = existsSync(path.resolve("data/runs/agent-ticker"));
    const baseUrl = await startFixtureApp();
    const response = await fetch(`${baseUrl}/api/v1/prices`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assets: ["BTC", "ETH", "SOL"] })
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.service).toBe("agent-ticker");
    expect(body.items.map((item: { ref: string }) => item.ref)).toEqual(["BTC", "ETH", "SOL"]);
    expect(body.items.every((item: { sourceCount: number }) => item.sourceCount >= 2)).toBe(true);
    expect(body.markdown).toBeUndefined();
    expect(body.proof).toBeUndefined();
    expect(existsSync(path.resolve("data/runs/agent-ticker"))).toBe(before);
  });

  it("rejects duplicates and cancels low-quality responses", async () => {
    const baseUrl = await startFixtureApp();
    const duplicate = await fetch(`${baseUrl}/api/v1/prices`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assets: ["BTC", "btc"] })
    });
    expect(duplicate.status).toBe(400);

    const poorUrl = await startFixtureApp({ AGENT_TICKER_FIXTURE_QUALITY: "poor" });
    const poor = await fetch(`${poorUrl}/api/v1/prices`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assets: ["BTC", "ETH", "SOL"] })
    });
    expect(poor.status).toBe(503);
    expect((await poor.json()).error).toBe("quality_threshold_not_met");
  });

  it("publishes precise catalog pricing and direct OpenAPI schema", async () => {
    const baseUrl = await startFixtureApp();
    const catalog = await (await fetch(`${baseUrl}/catalog`)).json();
    const item = catalog.services.find((service: { id: string }) => service.id === "agent-ticker");
    expect(item.priceUsd).toBe("0.005");

    const openapi = await (await fetch(`${baseUrl}/openapi.json`)).json();
    const operation = openapi.paths["/api/v1/prices"].post;
    expect(operation.responses["200"].content["application/json"].schema.properties.service.const).toBe(
      "agent-ticker"
    );
  });
});

async function startFixtureApp(extraEnv: NodeJS.ProcessEnv = {}): Promise<string> {
  const app = await createApp({
    X402_PAYMENT_MODE: "mock",
    AGENT_TICKER_PROVIDER_MODE: "fixture",
    X402_PRICE_AGENT_TICKER_USD: "0.005",
    ...extraEnv
  });
  const server = createServer(app);
  servers.push(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Fixture server did not expose a port.");
  return `http://127.0.0.1:${address.port}`;
}
