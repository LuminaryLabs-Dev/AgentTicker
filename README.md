# AgentTicker

![AgentTicker request and service flow](docs/assets/brand/social-card.png)

AgentTicker is the compact multi-source price route inside the six-service x402 API bundle currently published in this repository. The application still identifies its complete service catalog as **x402Scan Services**: five routes build deterministic workflow packets, while AgentTicker returns ordered price data directly and writes no run artifact.

The server defaults to mock payment mode, so its local acceptance path requires no wallet, facilitator, provider credentials, or real payment.

## Services

| Service | Endpoint | Default price | Output |
| --- | --- | ---: | --- |
| Source Packet | `POST /api/v1/source-packet` | `$0.05` | Sourcing plan and evidence checklist. |
| Research Directive | `POST /api/v1/research-directive` | `$0.05` | Research plan, tasks, and acceptance criteria. |
| Repository Audit | `POST /api/v1/repo-audit` | `$0.05` | Approval-gated repository audit packet. |
| Domain Extractor | `POST /api/v1/domain-extract` | `$0.05` | Domains, subdomains, and kit candidates. |
| Image Batch Review | `POST /api/v1/review-image-batch` | `$0.05` | Deterministic image-review scores. |
| AgentTicker | `POST /api/v1/prices` | `$0.005` | Compact batch USD-price response. |

Per-route prices can be overridden through [`.env.example`](.env.example). `GET /catalog` is the runtime service registry and `GET /openapi.json` is the canonical machine-readable contract.

## Run locally

Requirements: Node.js 22 or newer and npm.

```bash
npm ci
npm run dev
```

The default origin is `http://127.0.0.1:4021`.

| Endpoint | Purpose |
| --- | --- |
| `GET /` | Human-readable service landing page. |
| `GET /health` | Service count and payment mode. |
| `GET /health/agent-ticker` | Provider, circuit, and cache health. |
| `GET /catalog` | Registered services, prices, and sample inputs. |
| `GET /openapi.json` | OpenAPI 3.1 discovery document. |

## Try AgentTicker

The default mock path uses fixture data:

```bash
curl -X POST http://127.0.0.1:4021/api/v1/prices \
  -H 'content-type: application/json' \
  -d '{"assets":["BTC","ETH","SOL"]}'
```

AgentTicker accepts one to 50 curated symbols or `base:<contract>` and `solana:<contract>` references. It preserves input order, rejects duplicates after normalization, and returns decimal-string USD prices. A resolved item requires at least two fresh sources and no more than 100 basis points of source dispersion. The request returns `503 quality_threshold_not_met` when fewer than 90% of requested assets satisfy that contract.

Live provider mode integrates CoinGecko, Pyth, and DexScreener where applicable. The repository's live validator requires CoinGecko and Pyth keys; keep all provider credentials outside Git.

## Response models

The first five services return a shared packet containing `result`, human-readable `markdown`, `nextActions`, provenance, artifact location, and payment metadata. Successful packets are written under ignored `data/runs/` paths.

AgentTicker is the direct-response exception. It omits the packet wrapper and does not persist a run artifact. See [the service contract](docs/service-contract.md).

## Payment modes

| Mode | Behavior |
| --- | --- |
| `mock` | Default local path; routes execute without payment. |
| `testnet` | Uses the x402 Express middleware with an explicit receiving address. |
| `mainnet` | Requires approved production facilitator, network, address, and credential configuration. |

An unpaid request in an x402 mode receives `402 Payment Required`. The included x402 checks inspect that challenge; they do not settle a payment or prove paid-response delivery.

## Validate

```bash
npm run build
npm test
npm run smoke
npm run smoke:x402
npm run validate:agent-ticker
npm run validate:agent-ticker:x402
```

`npm run validate:agent-ticker:live` is credential-dependent. Deployment, marketplace registration, wallet changes, credential use, and funded settlement remain explicit operator actions.

## Current limitations

- No public deployment or successful funded payment was validated in this documentation cycle.
- The browser landing page still displays the stale phrase `PRIVATE X402 BUNDLE` even though this repository is public.
- `npm audit` currently reports two high-severity and one low-severity transitive advisories; review [the validation guide](docs/VALIDATION.md) before deployment.
- The x402 checks emit nonfatal warnings because their validator ignores three declared JSON Schema `uri` formats.
- Persisted packet services have no implemented retention, quota, or cleanup process.
- The repository contains no open-source license grant.

## Documentation

- [Documentation index](docs/README.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Operations](docs/OPERATIONS.md)
- [Validation](docs/VALIDATION.md)
- [x402scan listing gate](docs/x402scan-listing.md)
- [Visual identity](docs/visual-identity.md)

## Container

The multi-stage [`Dockerfile`](Dockerfile) builds with Node 22 and starts the compiled server on port `4021`. Building the image is separate from validating a deployment environment.

## License

No open-source license is granted for this repository at this time.
