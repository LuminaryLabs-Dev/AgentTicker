# Validation

## Credential-free checks

```bash
npm run build
npm test
npm run smoke
npm run smoke:x402
npm run validate:agent-ticker
npm run validate:agent-ticker:x402
```

| Command | Evidence produced |
| --- | --- |
| `npm run build` | TypeScript compilation. |
| `npm test` | Service, OpenAPI, and AgentTicker unit/integration behavior. |
| `npm run smoke` | Health, OpenAPI, and all six routes in mock mode. |
| `npm run smoke:x402` | Unpaid protected-route `402` challenge. |
| `npm run validate:agent-ticker` | Fixture health, price metadata, ordering, schemas, quality failures, and zero persistence. |
| `npm run validate:agent-ticker:x402` | Base Sepolia challenge, amount, route, and direct-response schema. |

## Observed baseline

Revision: `605855d88137b2f0806d739aa233ebbee8ff4a45`

Observed: 2026-08-01

- TypeScript build passed.
- Three Vitest files passed all eight tests.
- Mock smoke passed health, OpenAPI, and all six service routes.
- x402 smoke returned the expected unpaid `402`.
- Deterministic AgentTicker validation passed fixture, schema, quality, ordering, pricing, and persistence checks.
- AgentTicker x402 validation passed network, amount, route, and schema checks.
- Chromium Human View passed desktop and mobile responsive-layout checks with no console errors.
- The landing page still labels the bundle `PRIVATE` despite the repository's public visibility.
- x402 checks emitted nonfatal warnings for three JSON Schema `uri` declarations ignored by the validator.
- `npm audit` reported two high and one low transitive advisories with fixes available.

## Dependency gate

The observed advisories affect `fast-uri`, `postcss`, and `body-parser`. This documentation cycle does not alter the lockfile. Re-run `npm audit` against the current revision and review compatible dependency updates before production deployment.

## Live providers

```bash
npm run validate:agent-ticker:live
```

This requires both `COINGECKO_API_KEY` and `PYTH_API_KEY`. It requests BTC, ETH, and SOL in mock payment mode and requires positive, ordered, fresh, multi-source results with acceptable dispersion and zero persistence.

Live-provider success is not funded-payment proof.

## Human View

Start the local service and inspect:

- landing content and service count;
- current payment mode and prices;
- catalog and OpenAPI availability;
- AgentTicker health state;
- narrow and desktop landing layouts;
- browser console and request failures.

## Unsupported completion claims

Do not infer any of these from the standard checks:

- public deployment availability;
- production provider health;
- successful payment verification or settlement;
- paid retry and response delivery;
- x402scan registration;
- secure long-term packet retention;
- absence of dependency vulnerabilities.
- correct public/private wording on the current landing page.
