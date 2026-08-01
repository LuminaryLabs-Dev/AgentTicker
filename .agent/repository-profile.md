# Repository Profile

## Identity

- Repository: `LuminaryLabs-Dev/AgentTicker`
- Visibility: public
- Default branch: `main`
- Documentation source revision: `605855d88137b2f0806d739aa233ebbee8ff4a45`
- Package: `@luminarylabs/x402scan-services` version `0.1.0`
- Runtime requirement: Node.js 22 or newer

## Purpose

AgentTicker is the dedicated repository identity and direct-response market-price service inside a six-route x402 API bundle. The complete checked-in application retains the x402Scan Services catalog and includes five additional deterministic packet builders.

## Architecture

- TypeScript ESM and Express provide one HTTP service.
- A shared registry drives routing, catalog, OpenAPI, and payment metadata.
- Five services persist `ServicePacket` artifacts under ignored `data/runs/` paths.
- AgentTicker performs multi-source quote consensus and returns direct JSON without persistence.
- Mock mode is the default; testnet and mainnet use x402 middleware.

## Baseline evidence

- `npm ci`: completed; audit reported two high and one low transitive advisories.
- `npm run build`: passed.
- `npm test`: 8 of 8 tests passed across 3 files.
- `npm run smoke`: health, OpenAPI, and all six mock routes passed.
- `npm run smoke:x402`: unpaid `402` passed with nonfatal ignored-`uri` warnings.
- `npm run validate:agent-ticker`: deterministic acceptance path passed.
- `npm run validate:agent-ticker:x402`: unpaid network, amount, route, and schema checks passed.
- Human View: desktop and mobile layouts passed with no console errors; the landing page retains a stale `PRIVATE` label.

## Boundaries

- Do not expose `.env`, provider keys, wallet secrets, facilitator credentials, seed phrases, or generated packet data.
- Do not deploy, register, change wallet configuration, use credentials, or settle a payment without explicit approval.
- Do not claim public availability, live-provider health, or paid-response delivery without current proof.
- No open-source license is granted.
- This documentation cycle does not change source, dependencies, workflows, tests, configuration, runtime assets, or license files.

## Continuity

Inspect current remote state and any local checkout before acting. Preserve unrelated work, publish documentation through a review branch, and keep evidence outside source. Update this profile only when durable repository facts change.
