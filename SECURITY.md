# Security Policy

## Reporting a vulnerability

Do not disclose vulnerability details, credentials, private keys, seed phrases, provider tokens, `.env` contents, paid payloads, or request-derived artifacts in a public issue, pull request, discussion, or commit. Request a private reporting channel from a repository maintainer before sharing sensitive details.

Include the affected revision, route or component, impact, prerequisites, minimal reproduction, and suggested mitigation when safe. The repository does not currently document a dedicated security contact, response target, or supported-version matrix.

## Security-sensitive surfaces

- Express request handling and schema validation.
- x402 payment challenges, facilitator configuration, networks, and receiving addresses.
- CoinGecko, Pyth, and DexScreener provider integrations.
- Persisted packet data under ignored `data/runs/` paths.
- OpenAPI and catalog contracts used by automated clients.

AgentTicker does not persist successful price responses. The other five services persist request-derived packets and require an operator-managed retention policy before long-running deployment.

## Configuration

- Use `mock` mode for credential-free local work.
- Treat `X402_PAY_TO_EVM` as a public receiving address, but keep wallet secrets and facilitator credentials private.
- Keep all provider keys and `.env` files outside Git.
- Review generated packets before sharing them.
- Approve testnet/mainnet changes, deployments, registration, and funded settlement separately.

## Current dependency audit

At revision `605855d88137b2f0806d739aa233ebbee8ff4a45` on 2026-08-01, `npm audit` reports three transitive advisories with fixes available:

| Severity | Dependency | Advisory |
| --- | --- | --- |
| High | `fast-uri` | [GHSA-v2hh-gcrm-f6hx](https://github.com/advisories/GHSA-v2hh-gcrm-f6hx) |
| High | `postcss` | [GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849) |
| Low | `body-parser` | [GHSA-v422-hmwv-36x6](https://github.com/advisories/GHSA-v422-hmwv-36x6) |

This documentation change does not alter dependencies. Re-run the audit against the current lockfile and review compatible updates before production deployment.
