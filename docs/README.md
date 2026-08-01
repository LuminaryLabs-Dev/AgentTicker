# AgentTicker Documentation

AgentTicker is the dedicated repository name and the compact price endpoint inside the currently checked-in six-service x402Scan Services application.

| Need | Read |
| --- | --- |
| Public setup and usage | [`../README.md`](../README.md) |
| Runtime boundaries | [`ARCHITECTURE.md`](ARCHITECTURE.md) |
| Configuration and operation | [`OPERATIONS.md`](OPERATIONS.md) |
| Verification and current gates | [`VALIDATION.md`](VALIDATION.md) |
| Shared packet response | [`service-contract.md`](service-contract.md) |
| Deployment and listing gate | [`x402scan-listing.md`](x402scan-listing.md) |
| Visual assets and safe usage | [`visual-identity.md`](visual-identity.md) |

## Implemented service surface

| Route | Response model | Implemented purpose |
| --- | --- | --- |
| `POST /api/v1/source-packet` | Persisted packet | Sourcing research packet. |
| `POST /api/v1/research-directive` | Persisted packet | Research directive plan. |
| `POST /api/v1/repo-audit` | Persisted packet | Repository audit packet. |
| `POST /api/v1/domain-extract` | Persisted packet | Domain and kit extraction packet. |
| `POST /api/v1/review-image-batch` | Persisted packet | Deterministic image-batch review. |
| `POST /api/v1/prices` | Direct JSON | Ordered multi-source price results. |

Mock mode is the credential-free local path. The repository does not prove a public deployment, funded settlement, marketplace listing, or current live-provider success.
