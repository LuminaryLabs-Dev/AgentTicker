# x402Scan-Services Goal

Status: active

## Intent

Create a private, ready-to-run x402 service bundle that turns five existing
Luminary app ideas plus AgentTicker into paid API tools discoverable by x402scan.

## Success Criteria

- The repo exists privately under `LuminaryLabs-Dev/x402Scan-Services`.
- The API runs locally in mock payment mode without secrets.
- Five paid endpoints return useful deterministic packets.
- AgentTicker returns compact, live, multi-source batch prices without persistence.
- `/catalog` and `/openapi.json` describe every service for agent discovery.
- x402 payment configuration is present but does not use real credentials by default.
- Run packets are written only to ignored `data/runs/`.
- Build, tests, smoke, and browser-visible landing page validation pass.
- Credential-free, live-provider, and unpaid-x402 AgentTicker validators pass.

## Boundaries

- Do not copy full source products into this repo.
- Do not deploy, register on x402scan, settle payments, or use credentials without approval.
- Do not commit `.env`, tokens, source repo data dumps, generated run packets, or browser/profile state.
