# Operations

## Local runtime

Use Node.js 22 or newer:

```bash
npm ci
npm run dev
```

The default origin is `http://127.0.0.1:4021`. Mock payment mode runs without wallet or facilitator credentials. AgentTicker fixture mode provides deterministic quote data.

For compiled execution:

```bash
npm run build
npm start
```

## Configuration

Use [`.env.example`](../.env.example) as a reference and keep local values in an untracked `.env`.

| Group | Key behavior |
| --- | --- |
| Runtime | `PORT` and `PUBLIC_BASE_URL` control listening and published discovery URLs. |
| Payment | `X402_PAYMENT_MODE`, facilitator, network, and receiving address select mock or x402 behavior. |
| Pricing | A default and six per-route values control declared fixed USD prices. |
| Providers | AgentTicker mode, CoinGecko tier/key, Pyth key, and provider base URLs control quote acquisition. |

Invalid payment modes fall back to `mock`. Testnet and mainnet require `X402_PAY_TO_EVM`. Never place credentials, seed phrases, or private wallet material in repository files.

## Operational surfaces

```text
GET  /                       landing page
GET  /health                 process and payment-mode health
GET  /health/agent-ticker    provider, circuit, and cache health
GET  /catalog                registered services and prices
GET  /openapi.json           canonical API discovery
POST /api/v1/*               six service routes
```

Use the catalog or OpenAPI document for the current contracts instead of duplicating schemas in deployment scripts.

## Stored artifacts

The five packet routes persist successful responses under ignored `data/runs/` paths. AgentTicker does not use that storage. No retention, quota, deduplication, or cleanup process is implemented; operators must establish one before a long-running packet-service deployment.

## Deployment gate

Before deployment or x402scan registration:

1. Resolve or explicitly accept the current dependency advisories.
2. Run the complete credential-free validation sequence.
3. Run live-provider validation only with approved keys.
4. Review the public origin, receiving address, network, facilitator, and environment values.
5. Inspect one approved funded canary before claiming paid delivery.
6. Run discovery validation against the deployed HTTPS origin.

This repository does not establish a deployment target. Deployment, registration, wallet changes, credential use, and funded settlement remain operator-controlled actions.
