import { once } from "node:events";
import { createServer } from "node:http";
import { createApp } from "../src/server.js";
import { services } from "../src/services/index.js";

const expectPaymentRequired = process.argv.includes("--expect-payment-required");
const port = Number(process.env.PORT ?? "4021");
const baseUrl = `http://127.0.0.1:${port}`;

const smokeEnv: NodeJS.ProcessEnv = {
  ...process.env,
  ...(process.env.X402_PAYMENT_MODE === "testnet" || process.env.X402_PAYMENT_MODE === "mainnet"
    ? {}
    : { AGENT_TICKER_PROVIDER_MODE: process.env.AGENT_TICKER_PROVIDER_MODE ?? "fixture" })
};
const app = await createApp(smokeEnv);
const server = createServer(app);
server.listen(port);
await once(server, "listening");

try {
  const health = await fetchJson(`${baseUrl}/health`);
  assertEqual(health.ok, true, "health.ok");
  assertEqual(health.serviceCount, 6, "health.serviceCount");

  const openapi = await fetchJson(`${baseUrl}/openapi.json`);
  assertEqual(openapi.openapi, "3.1.0", "openapi version");

  if (expectPaymentRequired) {
    const response = await fetch(`${baseUrl}${services[0].path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(services[0].sampleInput)
    });
    if (response.status !== 402) {
      const body = await response.text();
      throw new Error(`expected 402 from x402 route, got ${response.status}: ${body}`);
    }
    console.log("smoke:x402 ok: protected route returned 402");
    process.exitCode = 0;
  } else {
    for (const service of services) {
      const response = await fetch(`${baseUrl}${service.path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(service.sampleInput)
      });
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`${service.id} failed: ${response.status} ${body}`);
      }
      const packet = await response.json();
      assertEqual(packet.service, service.id, `${service.id}.service`);
      if (service.responseMode === "direct") {
        if (!Array.isArray(packet.items) || packet.items.length === 0) {
          throw new Error(`${service.id} returned incomplete direct response`);
        }
      } else if (!packet.runId || !packet.markdown || !packet.proof?.artifactPath) {
        throw new Error(`${service.id} returned incomplete packet`);
      }
    }

    console.log("smoke ok: health, openapi, and six paid mock endpoints passed");
  }
} finally {
  server.close();
}

async function fetchJson(url: string): Promise<any> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} failed: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}
