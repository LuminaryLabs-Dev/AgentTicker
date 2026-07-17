# x402Scan-Services

Private Luminary Labs service repo for six small x402-ready agent tools.

The app is one Express API with deterministic packet builders distilled from
five existing Luminary products plus AgentTicker live market data. It defaults to `mock` payment mode so it runs
without wallet credentials, facilitator credentials, deployment, or real
payments.

## Services

| Source product | Paid endpoint | Purpose |
|---|---|---|
| `NexusSourceIt` | `POST /api/v1/source-packet` | Build a sourcing research packet for a target object or lead. |
| `OpenResearch` | `POST /api/v1/research-directive` | Turn a research goal into a durable directive plan. |
| `NexusGitHubManager` | `POST /api/v1/repo-audit` | Produce an approval-gated repo audit packet. |
| `NexusRealtime-Automations` | `POST /api/v1/domain-extract` | Extract domains, subdomains, and kit candidates from an app idea. |
| `PrintGen` | `POST /api/v1/review-image-batch` | Score image batches for product/review decisions. |
| `AgentTicker` | `POST /api/v1/prices` | Refresh up to 50 current crypto prices in one compact response. |

AgentTicker accepts curated symbols such as `BTC`, `ETH`, and `SOL`, plus
`base:<contract>` and `solana:<contract>` references. Unlike the five packet
builders, it returns compact JSON directly and never writes run artifacts.

## Run Locally

```bash
npm install
npm run dev
```

Open:

- `GET http://127.0.0.1:4021/`
- `GET http://127.0.0.1:4021/catalog`
- `GET http://127.0.0.1:4021/openapi.json`

## Payment Modes

- `mock`: default; no charge, no wallet, no facilitator call.
- `testnet`: uses the official `@x402/express` middleware with testnet route config.
- `mainnet`: same middleware path, but requires explicit production facilitator/network/pay-to configuration.

Do not put private keys, wallet seed phrases, CDP keys, or `.env` contents in
this repo. `X402_PAY_TO_EVM` is a public receiving address, not a secret, but it
is still environment-driven.

## Validate

```bash
npm run build
npm test
npm run smoke
npm run smoke:x402
npm run validate:agent-ticker
npm run validate:agent-ticker:x402
```

`npm run smoke:x402` only verifies that protected routes return `402 Payment
Required` before service execution. It does not settle a payment.

`npm run validate:agent-ticker` is credential-free and checks fixture pricing,
ordering, schemas, quality failures, precise micropayment metadata, and zero
packet persistence. `npm run validate:agent-ticker:x402` validates AgentTicker's
unpaid Base Sepolia challenge and `$0.005` atomic amount. With provider keys in
the environment, `npm run validate:agent-ticker:live` checks BTC, ETH, and SOL
against CoinGecko and Pyth freshness and consensus requirements.

Live AgentTicker requires `COINGECKO_API_KEY` and `PYTH_API_KEY`. Use
`COINGECKO_API_TIER=demo` or `pro`; provider keys must never enter git.

## x402scan Discovery

`/openapi.json` is the canonical discovery document. Paid operations include:

- request body schema
- response schema
- `402 Payment Required`
- `x-payment-info` with fixed USD price and x402 protocol declaration

Before registering a deployed URL with x402scan, run:

```bash
npx -y @agentcash/discovery@latest check "$PUBLIC_BASE_URL"
```

Registration, deployment, CDP credentials, wallet changes, and real payments
require explicit approval.
