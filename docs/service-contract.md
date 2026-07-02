# Service Contract

Every paid endpoint returns this shared packet shape:

```json
{
  "service": "source-packet",
  "runId": "source-packet-...",
  "createdAt": "2026-07-02T00:00:00.000Z",
  "result": {},
  "markdown": "# Human-readable packet",
  "nextActions": [],
  "proof": {
    "sourceProduct": "NexusSourceIt",
    "sourceRepo": "LuminaryLabs-Dev/NexusSourceIt",
    "distilledFrom": "small deterministic service contract",
    "inputHash": "sha256:...",
    "artifactPath": "data/runs/source-packet/.../packet.json",
    "version": "0.1.0"
  },
  "payment": {
    "mode": "mock",
    "status": "not_charged",
    "priceUsd": "0.05",
    "network": "eip155:84532"
  }
}
```

The `result` object is service-specific. The `markdown` field gives agents and
humans a compact renderable summary without needing to infer structure from raw
JSON.
