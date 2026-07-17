# x402Scan-Services Memory

## Purpose

`x402Scan-Services` is a private LuminaryLabs-Dev API repo for monetizing small
agent-facing tools through x402-compatible paid endpoints.

## Architecture

- One TypeScript/Express server owns all routes.
- `mock` payment mode is the default local path.
- `testnet` and `mainnet` modes use the official `@x402/express` middleware.
- Service contracts live in `src/services/` and expose both Zod validation and
  OpenAPI JSON schema.
- `src/catalog.ts` is the service registry used by `/catalog`, payment config,
  and OpenAPI generation.
- Run packets are persisted under ignored `data/runs/<service>/<runId>/packet.json`.

## Conventions

- Keep each service deterministic and small; do not import full source repo code.
- Keep `.env` and all credentials out of git.
- Treat `PUBLIC_BASE_URL` as the deployment-facing URL used in OpenAPI examples.
- Use `goal.md` for active success criteria.
- Update this file only when a lasting architecture or operating convention changes.

## Audit Snapshot (2026-07-17)

### Intent

- Explain the repository's actual purpose, execution path, health, and launch risks.

### Findings

- `main` is clean at `04eca05` and matches `origin/main`; the repository has two commits.
- The implementation is a deterministic packet-generator bundle, not live research,
  repository inspection, domain analysis, or image-vision infrastructure.
- Build, three Vitest tests, mock smoke, and a manually invoked testnet `402` gate pass.
- `npm run smoke:x402` uses POSIX inline environment assignments and fails on Windows.
- The service handler persists every successful packet twice to populate `artifactPath`.
- The x402 middleware runs handlers before settlement and buffers their responses; therefore,
  failed settlement can leave an already-written packet on disk.
- The Bazaar discovery extension advertises each service result schema while its example and
  real response use the larger shared `ServicePacket` envelope.
- x402 startup logs warnings that JSON Schema `uri` formats are ignored by its validator.
- Run storage has no retention, quota, cleanup, or duplicate-write protection.
- Tests cover service samples and OpenAPI presence, but not invalid input, persistence,
  error handling, settlement failure, catalog consistency, or full response schemas.
- Dependency installation reports zero known vulnerabilities as of this audit.
- Docker runtime and browser-visible landing validation were not available in this session.
- Launch remains gated on deployment approval, discovery validation, wallet approval, and an
  inspected settled testnet payment.

## x402scan Market-Data Research (2026-07-17)

### Intent

- Identify a CoinGecko-like x402 service that agents can call for current crypto prices.

### Findings

- The strongest match is OnchainExpat's `POST /api/x402-crypto/price-feed` at
  `https://x402.onchainexpat.com`; its live x402 v2 challenge requests $0.02 USDC on Base or
  Solana and advertises current USD price, 1h/24h/7d/30d changes, market cap, volume, supply,
  ATH/ATL, and optional seven-day history for symbols, names, or contract addresses.
- The cheapest focused alternative is x402Factory's `POST /base/coinprice` at
  `https://x402factory.ai`; its live x402 v1 challenge requests $0.001 USDC on Base and
  advertises individual major-token spot/24h statistics or a fixed basket of 24 large-cap coins.
- `https://brapi.dev/api/x402/crypto-prices` is listed at $0.01 but currently returns a normal
  HTML website response instead of an x402 challenge or JSON API response.
- Pinion's listed Base-token price endpoint currently fails standard TLS hostname validation.
- Prefer OnchainExpat for CoinGecko-like breadth and current x402 v2 compatibility; consider
  x402Factory when cost and fast large-cap spot lookup matter more than breadth.
- A paid response was not purchased, so data freshness and post-payment payload correctness
  remain unverified.

## x402scan Competitive Direction (2026-07-17)

### Intent

- Build a narrowly competitive x402scan listing, not a general CoinGecko competitor or a broad
  trading-intelligence platform.

### Direction

- Build **AgentTicker**: "one x402 payment, up to 50 current prices, zero client API keys."
- The primary route accepts an arbitrary mixed batch of symbols and chain-qualified contract
  addresses, preserves input order, and returns compact normalized USD prices.
- Every item includes canonical identity, `priceUsd`, `change24h`, `fetchedAt`, `ageMs`, source
  count, confidence/dispersion, and an explicit stale or unresolved status.
- Compete against OnchainExpat's richer $0.02 single-token response and x402Factory's $0.001
  major-token/fixed-basket response with arbitrary batching, x402 v2, and stronger freshness
  semantics.
- Launch route: `POST /api/v1/prices`, supporting up to 50 assets for one predictable $0.005
  micropayment. Revisit batch size and pricing after provider costs, cache behavior, rate limits,
  and abuse exposure are measured.
- Add a compact delta mode that accepts the previous snapshot and returns only changed,
  stale, or newly unresolved assets, reducing agent context and token usage.
- Do not settle payment when the service cannot satisfy the declared freshness threshold or
  resolve the requested minimum percentage of the batch.
- Publish free source-health, cache-age, schema, and latency surfaces so agents can decide whether
  to pay before invoking the endpoint.
- Scope the MVP to Base, Solana, and approximately 50 liquid assets before expanding coverage.
- Avoid charts, news, historical analytics, trade recommendations, execution, and portfolio UI.

### Marketplace Position

- The product is not "better CoinGecko." It is the cheapest reliable way for an autonomous agent
  to refresh an arbitrary watchlist or portfolio through one x402 v2 payment.
- The defensible operational moat is reliable normalization, cross-chain identity resolution,
  transparent freshness, batch efficiency, compact responses, and no-charge failure semantics.

### Planned Validation Path

- Add `npm run validate:agent-ticker` as a credential-free deterministic validator using injected
  provider fixtures and an ephemeral local port. It must verify health, catalog/OpenAPI exposure,
  compact response shape, input ordering, decimal-string prices, quality thresholds, `400` input
  failures, unpaid `503` quality failures, and zero AgentTicker run-packet writes.
- Add `npm run validate:agent-ticker:live` for operators with CoinGecko and Pyth credentials. It
  must query BTC, ETH, and SOL in mock-payment mode and require positive prices, two or more
  sources, age within 30 seconds, dispersion within 100 bps, correct order, and no persistence.
- Add `npm run validate:agent-ticker:x402` as a cross-platform unpaid testnet probe. It must require
  no provider credentials, receive `402`, decode the challenge, and assert the AgentTicker route,
  Base Sepolia network, direct-response schema, and 5,000 USDC atomic units for the $0.005 price.
- Keep the funded settlement canary separate and approval-gated. After approval, call BTC/ETH/SOL
  once through the production payment client, compare the response against upstream snapshots,
  and confirm both settlement and response delivery.
- Treat all three non-funded validators as the user-runnable acceptance path before deployment or
  x402scan registration.

## AgentTicker Implementation (2026-07-17)

### Intent

- Implement the planned AgentTicker MVP and its user-runnable acceptance path.

### Delivered

- `POST /api/v1/prices` accepts one to 50 curated symbols or `base:` and `solana:` contract
  references, preserves request order, and returns direct compact JSON rather than a run packet.
- The service combines CoinGecko, Pyth, and DexScreener quotes, requires at least two fresh sources,
  rejects dispersion above 100 basis points, and returns an unpaid `503` when fewer than 90% of
  requested assets satisfy the quality contract.
- Prices are decimal strings; the fixed default x402 price is preserved exactly as `$0.005` and
  becomes 5,000 atomic USDC units in the Base Sepolia challenge.
- A five-second bounded cache, provider timeouts, circuit breakers, source health, and cache metrics
  are exposed through `GET /health/agent-ticker`.
- AgentTicker responses are not persisted. The shared packet path now writes legacy service packets
  once with their final artifact path instead of performing the previous duplicate write.
- OpenAPI, catalog, Bazaar discovery metadata, landing content, environment examples, and operator
  documentation now include the sixth service and its direct response contract.
- `npm run validate:agent-ticker` provides deterministic credential-free validation;
  `npm run validate:agent-ticker:live` checks BTC, ETH, and SOL against configured live providers;
  `npm run validate:agent-ticker:x402` verifies the unpaid testnet challenge and exact price.

### Verification

- TypeScript build, all eight Vitest tests, deterministic AgentTicker validation, six-service mock
  smoke, legacy x402 smoke, AgentTicker x402 schema/amount validation, and `git diff --check` pass.
- Live provider validation was not executed because `COINGECKO_API_KEY` and `PYTH_API_KEY` are not
  present in the local environment.
- The funded settlement canary remains approval-gated and was not executed.
- x402 continues to emit pre-existing nonfatal warnings for three legacy JSON Schema `uri` formats.

## AgentTicker Test And Listing Handoff (2026-07-17)

### Intent

- Give the operator an exact path from local verification to a public x402scan listing.

### Findings

- The current workspace uses Node `v23.3.0`; `@agentcash/discovery` correctly discovers and checks
  AgentTicker but can terminate with a Windows libuv assertion under that non-LTS runtime.
- Running the same commands through ephemeral Node 22 succeeds without changing the installed
  system runtime: `npx -y -p node@22 -p @agentcash/discovery@latest discovery ...`.
- Local discovery resolved all ten OpenAPI routes and classified `POST /api/v1/prices` as paid x402
  at exactly `$0.005`; its direct endpoint check also passed.
- x402scan's current registration flow accepts a public HTTPS origin at
  `https://www.x402scan.com/resources/register`, discovers `/openapi.json`, and probes runtime `402`
  behavior before listing resources.
- The implementation is still local: 21 working-tree paths are modified or untracked on `main`, so
  deployment cannot include AgentTicker until those changes are reviewed, committed, and pushed.
- Production deployment needs a public receiving address, CoinGecko key, Pyth key, Base mainnet
  network configuration, public HTTPS origin, and an approved facilitator configuration.
- Coinbase's current CDP facilitator requires authenticated `verify`, `settle`, and `supported`
  requests. The repository's `HTTPFacilitatorClient` currently supplies only a URL, so Base mainnet
  can advertise a valid `402` challenge but cannot complete a paid retry through CDP as written.
- Testnet remains fully deployable through the unauthenticated `https://x402.org/facilitator`.
  Before mainnet launch, add `@coinbase/x402` facilitator configuration (or an equivalent
  `createAuthHeaders` provider), validate CDP authentication, and run one approved funded canary.

## Replit Deployment Decision (2026-07-17)

### Intent

- Use Replit, rather than Render, for AgentTicker's public deployment and x402scan origin.

### Findings

- Import the private `LuminaryLabs-Dev/x402Scan-Services` repository through Replit's GitHub import;
  the Replit OAuth application may need explicit access to the GitHub organization.
- Use a public Reserved VM deployment because Replit identifies it as the always-on API-server
  option with predictable performance and a stable `*.replit.app` origin.
- Configure `npm ci && npm run build` as the published build command and `npm start` as the run
  command. The existing server reads Replit's `PORT` environment variable.
- Replit workspace secrets do not automatically transfer into published deployments. Provider,
  payment, wallet, and public-origin values must be added again as published app secrets.
- Deploy Base Sepolia first with the unauthenticated x402.org facilitator, run public health,
  runtime `402`, and AgentCash discovery checks, then register the root `https://*.replit.app`
  origin with x402scan.
- Replit does not remove the CDP mainnet-authentication blocker; mainnet still requires the planned
  facilitator-authentication patch and an approved funded canary.

## Dedicated GitHub Repository (2026-07-17)

### Intent

- Create a private, empty repository dedicated to AgentTicker for a later reviewed push.

### Findings

- Created `LuminaryLabs-Dev/AgentTicker` at `https://github.com/LuminaryLabs-Dev/AgentTicker` with
  private visibility and no initial commit.
- No local Git remote was changed and no source code was pushed; the existing
  `LuminaryLabs-Dev/x402Scan-Services` origin remains intact.

## Dedicated Repository Publication (2026-07-17)

### Intent

- Publish the complete current workspace and its existing Git history to the private
  `LuminaryLabs-Dev/AgentTicker` repository on `main`.

### Pre-Push Verification

- No likely embedded credentials were detected across tracked and untracked candidate files.
- TypeScript build, all eight Vitest tests, deterministic AgentTicker validation, and the unpaid
  AgentTicker x402 challenge validation pass immediately before publication.
- The existing `origin` remains `LuminaryLabs-Dev/x402Scan-Services`; publication uses a separate
  `agentticker` remote so the original repository relationship is preserved.

### Publication Result

- The complete workspace and existing history were pushed successfully to private repository
  `LuminaryLabs-Dev/AgentTicker` on its `main` default branch.
- The original `origin/main` upstream remains unchanged; the new repository is available through
  the separate local `agentticker` remote.

## Repository Visibility Change (2026-07-17)

### Intent

- Make `LuminaryLabs-Dev/AgentTicker` publicly accessible.

### Result

- GitHub visibility was changed from private to public and verified through GitHub's repository API.
- The public repository URL remains `https://github.com/LuminaryLabs-Dev/AgentTicker`.
- The README no longer describes the repository as private.
