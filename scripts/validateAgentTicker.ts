import { once } from "node:events";
import { existsSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { createApp } from "../src/server.js";

const mode = process.argv[2] ?? "fixture";

if (mode === "fixture") {
  await validateFixture();
} else if (mode === "live") {
  await validateLive();
} else if (mode === "x402") {
  await validateX402();
} else {
  throw new Error(`Unknown AgentTicker validation mode: ${mode}`);
}

async function validateFixture(): Promise<void> {
  const before = listAgentTickerArtifacts();
  await withApp(
    {
      X402_PAYMENT_MODE: "mock",
      AGENT_TICKER_PROVIDER_MODE: "fixture",
      X402_PRICE_AGENT_TICKER_USD: "0.005"
    },
    async (baseUrl) => {
      const health = await fetchJson(`${baseUrl}/health/agent-ticker`);
      assertEqual(health.ok, true, "health.ok");

      const catalog = await fetchJson(`${baseUrl}/catalog`);
      const catalogItem = catalog.services.find((service: { id: string }) => service.id === "agent-ticker");
      assertEqual(catalogItem?.priceUsd, "0.005", "catalog price");

      const openapi = await fetchJson(`${baseUrl}/openapi.json`);
      const directSchema = openapi.paths?.["/api/v1/prices"]?.post?.responses?.["200"]?.content?.["application/json"]?.schema;
      assertEqual(directSchema?.properties?.service?.const, "agent-ticker", "direct OpenAPI schema");

      const result = await postJson(`${baseUrl}/api/v1/prices`, { assets: ["BTC", "ETH", "SOL"] });
      assertEqual(result.status, 200, "fixture status");
      const body = await result.response.json();
      assertEqual(body.resolved, 3, "fixture resolved");
      assertEqual(body.items.map((item: { ref: string }) => item.ref).join(","), "BTC,ETH,SOL", "input order");
      if (!body.items.every((item: { priceUsd: unknown; sourceCount: number }) =>
        typeof item.priceUsd === "string" && item.sourceCount >= 2)) {
        throw new Error("fixture response did not contain decimal-string multi-source prices");
      }

      const duplicate = await postJson(`${baseUrl}/api/v1/prices`, { assets: ["BTC", "btc"] });
      assertEqual(duplicate.status, 400, "duplicate status");
    }
  );

  await withApp(
    {
      X402_PAYMENT_MODE: "mock",
      AGENT_TICKER_PROVIDER_MODE: "fixture",
      AGENT_TICKER_FIXTURE_QUALITY: "poor"
    },
    async (baseUrl) => {
      const result = await postJson(`${baseUrl}/api/v1/prices`, { assets: ["BTC", "ETH", "SOL"] });
      assertEqual(result.status, 503, "quality failure status");
      const body = await result.response.json();
      assertEqual(body.error, "quality_threshold_not_met", "quality failure code");
    }
  );

  assertEqual(listAgentTickerArtifacts().join("\n"), before.join("\n"), "AgentTicker persistence");
  console.log("validate:agent-ticker ok: fixture, schema, quality, ordering, pricing, and persistence passed");
}

async function validateLive(): Promise<void> {
  if (!process.env.COINGECKO_API_KEY || !process.env.PYTH_API_KEY) {
    throw new Error("COINGECKO_API_KEY and PYTH_API_KEY are required for live validation.");
  }
  const before = listAgentTickerArtifacts();
  await withApp(
    {
      ...process.env,
      X402_PAYMENT_MODE: "mock",
      AGENT_TICKER_PROVIDER_MODE: "live"
    },
    async (baseUrl) => {
      const health = await fetchJson(`${baseUrl}/health/agent-ticker`);
      assertEqual(health.ok, true, "live health.ok");
      const result = await postJson(`${baseUrl}/api/v1/prices`, {
        assets: ["BTC", "ETH", "SOL"],
        maxAgeMs: 30_000
      });
      assertEqual(result.status, 200, "live status");
      const body = await result.response.json();
      assertEqual(
        body.items.map((item: { ref: string }) => item.ref).join(","),
        "BTC,ETH,SOL",
        "live input order"
      );
      for (const item of body.items) {
        if (
          item.status !== "ok" ||
          Number(item.priceUsd) <= 0 ||
          item.sourceCount < 2 ||
          item.ageMs > 30_000 ||
          item.dispersionBps > 100
        ) {
          throw new Error(`live validation failed for ${item.ref}: ${JSON.stringify(item)}`);
        }
      }
      console.log("validate:agent-ticker:live ok: BTC, ETH, and SOL passed freshness and consensus checks");
    }
  );
  assertEqual(listAgentTickerArtifacts().join("\n"), before.join("\n"), "live AgentTicker persistence");
}

async function validateX402(): Promise<void> {
  await withApp(
    {
      X402_PAYMENT_MODE: "testnet",
      X402_NETWORK: "eip155:84532",
      X402_PAY_TO_EVM: "0x000000000000000000000000000000000000dEaD",
      X402_FACILITATOR_URL: "https://x402.org/facilitator",
      X402_PRICE_AGENT_TICKER_USD: "0.005",
      AGENT_TICKER_PROVIDER_MODE: "fixture"
    },
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/prices`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ assets: ["BTC", "ETH", "SOL"] })
      });
      assertEqual(response.status, 402, "x402 status");
      const encoded = response.headers.get("payment-required");
      if (!encoded) throw new Error("x402 response did not include payment-required header");
      const challenge = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
      const acceptance = challenge.accepts?.find(
        (item: { network?: string }) => item.network === "eip155:84532"
      );
      assertEqual(acceptance?.amount, "5000", "x402 atomic amount");
      assertEqual(challenge.resource?.url?.endsWith("/api/v1/prices"), true, "x402 resource URL");
      assertEqual(
        challenge.extensions?.bazaar?.info?.output?.schema?.properties?.service?.const,
        "agent-ticker",
        "x402 direct response schema"
      );
      console.log("validate:agent-ticker:x402 ok: unpaid challenge, network, amount, and schema passed");
    }
  );
}

async function withApp(
  env: NodeJS.ProcessEnv,
  operation: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = await createApp(env);
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Validation server did not expose a port.");
  try {
    await operation(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function fetchJson(url: string): Promise<any> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} failed: ${response.status} ${await response.text()}`);
  return response.json();
}

async function postJson(url: string, body: unknown): Promise<{ status: number; response: Response }> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  return { status: response.status, response };
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function listAgentTickerArtifacts(): string[] {
  const root = path.resolve("data/runs/agent-ticker");
  if (!existsSync(root)) return [];
  const files: string[] = [];
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else files.push(path.relative(root, absolute));
    }
  };
  visit(root);
  return files.sort();
}
