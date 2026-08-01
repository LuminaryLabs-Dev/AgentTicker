# AgentTicker Repository Guide

## Purpose

This repository packages six x402-ready TypeScript/Express services. `AgentTicker` is both the repository name and the direct-response crypto-price service; the complete runtime catalog retains the `x402Scan Services` identity.

Five services return deterministic `ServicePacket` envelopes and persist successful packets under ignored `data/runs/`. `POST /api/v1/prices` returns compact ordered price data and must not persist artifacts.

## Start here

1. Read `memory.md`, `goal.md`, `README.md`, and `docs/ARCHITECTURE.md`.
2. Inspect `src/services/index.ts` before changing service discovery or ordering.
3. Inspect `src/catalog.ts`, `src/openapi.ts`, and `src/x402.ts` together before changing prices, schemas, routes, or payment behavior.
4. Inspect `src/agentTicker.ts` and `src/services/agentTicker.ts` before changing provider, quality, cache, or response behavior.

## Commands

```bash
npm ci
npm run build
npm test
npm run smoke
npm run smoke:x402
npm run validate:agent-ticker
npm run validate:agent-ticker:x402
```

`npm run validate:agent-ticker:live` requires approved provider credentials. None of the standard checks proves funded settlement.

## Architecture rules

- Keep service definitions, Zod validation, JSON Schemas, examples, and builders together under `src/services/`.
- Register services through `src/services/index.ts`; routing, catalog, OpenAPI, and payment metadata derive from that registry.
- Preserve the shared packet envelope and ignored artifact path for the five deterministic packet services.
- Preserve AgentTicker's direct response, ordered results, quality gate, bounded cache, and zero-persistence contract.
- Keep mock mode as the credential-free default.
- Keep `.env`, provider keys, wallet secrets, facilitator credentials, seed phrases, paid payloads, and generated packets out of Git.
- Treat deployment, registration, wallet changes, credentials, and real payments as approval-gated actions.
- Do not claim live-provider, public-deployment, or funded-payment success without current evidence.

## Known gates

- The current dependency audit reports two high and one low transitive advisories.
- x402 validation emits nonfatal ignored-`uri`-format warnings.
- Packet storage has no implemented retention, quota, or cleanup policy.
- The repository does not contain an open-source license grant.

## Documentation

Update `memory.md` only when durable architecture or operating conventions change. Keep active criteria in `goal.md`, and do not treat dated memory entries as proof of the current checkout.
