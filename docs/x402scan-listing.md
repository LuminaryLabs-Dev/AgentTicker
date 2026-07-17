# x402scan Listing Notes

## Launch Listing

Provider: `Luminary Labs`

API title: `x402Scan Services`

Base URL: set by `PUBLIC_BASE_URL` after deployment.

Discovery URL:

```text
<PUBLIC_BASE_URL>/openapi.json
```

## Paid Resources

- `POST /api/v1/source-packet`: sourcing research packet.
- `POST /api/v1/research-directive`: research directive plan.
- `POST /api/v1/repo-audit`: approval-gated repo audit packet.
- `POST /api/v1/domain-extract`: domain and kit extraction packet.
- `POST /api/v1/review-image-batch`: product image review packet.
- `POST /api/v1/prices`: compact multi-source batch crypto prices.

## Registration Gate

Do not register until:

- deployed URL is approved
- receiving wallet address is approved
- `npm run build`, `npm test`, and `npm run smoke` pass
- `npx -y @agentcash/discovery@latest check "$PUBLIC_BASE_URL"` passes
- at least one testnet x402 call has been inspected
