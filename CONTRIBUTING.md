# Contributing

Contributions should preserve the shared service registry and the distinction between persisted workflow packets and AgentTicker's direct, non-persisted response.

## Local setup

Use Node.js 22 or newer:

```bash
npm ci
npm run dev
```

Mock payment mode is the default. Copy values from `.env.example` into an untracked `.env` only when local configuration is needed.

## Implementation rules

- Follow the existing TypeScript ESM style and retain `.js` suffixes on local runtime imports.
- Define service validation, JSON Schemas, examples, pricing metadata, and builders through the existing service-definition pattern.
- Register services in `src/services/index.ts` so routing, catalog, OpenAPI, and x402 metadata stay aligned.
- Keep the five packet services compatible with `docs/service-contract.md`.
- Preserve AgentTicker's input ordering, direct-response shape, quality failures, and zero-persistence behavior.
- Keep payment configuration environment-driven and mock-safe by default.
- Do not commit dependencies, build output, generated packets, `.env`, credentials, keys, seed phrases, or wallet material.

## Verification

```bash
npm run build
npm test
npm run smoke
npm run smoke:x402
npm run validate:agent-ticker
npm run validate:agent-ticker:x402
```

Run `npm audit` and record unresolved advisories. Live-provider validation requires approved CoinGecko and Pyth keys. Funded settlement, deployment, marketplace registration, and wallet changes require separate approval.

## Review summary

Describe the changed contract, affected routes, validation performed, generated artifacts, security implications, and anything not verified. Do not treat an unpaid `402` challenge as successful payment settlement.
