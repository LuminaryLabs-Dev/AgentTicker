# Architecture

## Runtime shape

```text
HTTP client
  -> Express application
    +-> public discovery and health routes
    `-> x402 payment middleware
      -> service registry
        +-> five deterministic builders -> ServicePacket -> data/runs/
        `-> AgentTicker providers -> quality gate -> direct JSON response
```

One TypeScript application owns routing, payment gating, service execution, discovery metadata, and packet persistence. The runtime calls the complete catalog **x402Scan Services** even though this repository and its direct price service are named AgentTicker.

## Service registry

`src/services/index.ts` is the canonical ordered registry. Each service definition supplies its route, operation identity, default price, environment override, Zod input schema, JSON input and output schemas, sample input, response mode, and builder.

`src/server.ts`, `src/catalog.ts`, `src/openapi.ts`, and `src/x402.ts` consume that shared registry. Route or schema changes therefore affect runtime dispatch, discovery, and payment metadata together.

## Response boundaries

Five deterministic services return the shared envelope documented in [`service-contract.md`](service-contract.md). Their successful packets include provenance and are written under:

```text
data/runs/<service>/<runId>/packet.json
```

AgentTicker is explicitly `responseMode: direct`. It returns ordered market data without Markdown, next actions, proof wrappers, or artifact persistence.

## AgentTicker path

`src/services/agentTicker.ts` validates one to 50 supported symbols or Base/Solana contract references. `src/agentTicker.ts` owns normalization, providers, cache, consensus, and health:

1. Normalize references and reject duplicates.
2. Reuse a quote cache entry for at most five seconds.
3. Collect deterministic fixture quotes or configured live-provider quotes.
4. Keep positive quotes inside the requested freshness window.
5. Require at least two sources and at most 100 basis points of dispersion.
6. Return median USD prices as decimal strings in request order.
7. Fail with `503 quality_threshold_not_met` when fewer than 90% resolve.

Provider requests use a two-second timeout. Five consecutive failures open a provider circuit for 30 seconds. Health and cache state are exposed at `GET /health/agent-ticker`.

## Payment boundary

`src/catalog.ts` derives payment mode, network, facilitator, receiving address, and prices from environment values. Mock mode is the fallback. Testnet and mainnet install the x402 Express middleware and require a receiving address.

An unpaid challenge proves route protection and declared payment metadata only. It does not prove verification, settlement, paid retry, or response delivery.

## Discovery boundary

- `GET /catalog` returns the registered service catalog and configured prices.
- `GET /openapi.json` generates OpenAPI 3.1 paths and x402 payment metadata.
- `GET /health` returns service count and payment mode.
- `GET /health/agent-ticker` exposes provider and cache health.

OpenAPI remains the machine-readable source of request and response schemas. Documentation should explain behavior without duplicating every generated schema.
