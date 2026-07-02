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
