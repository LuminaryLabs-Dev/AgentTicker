# Visual Identity

AgentTicker uses a compact payment-ring and market-pulse mark. The wider editorial artwork represents the repository's real runtime: an agent request crosses an x402 gate, then resolves either to direct market data or one of five deterministic result packets.

## Visual brief

- **Audience:** agent builders, API operators, and x402 ecosystem developers.
- **Metaphor:** verified information crossing a machine-payment boundary.
- **Style:** flat paper-cut forms with restrained screen-print texture.
- **Avoid:** cryptocurrency logos, trading promises, currency symbols, live dashboards, photorealistic coins, glossy 3D, neon machinery, and claims of successful settlement.

## Palette

| Role | Color | Use |
| --- | --- | --- |
| Deep navy | `#102A43` | Grounding, outlines, and dark fields. |
| Teal | `#0E8A8A` | Primary signal and data flow. |
| Mint | `#76D7B5` | Verified response accents. |
| Amber | `#F2B544` | Payment boundary and controlled emphasis. |
| Warm paper | `#F4E9D8` | Editorial background and negative space. |
| Coral | `#D96C5B` | Sparse secondary accents. |

Do not rely on color alone to explain the request path. Preserve sufficient contrast between the mark and its background.

## Asset meanings

- `logo-transparent.png` is the primary full-resolution mark.
- `logo-1024.png`, `logo-512.png`, and `logo-256.png` are padded size variants.
- `logo-mask.svg` is the editable single-color version.
- `cover-1280x640.png` explains request, payment gate, and response families without labels.
- `social-card.png` combines the cover and mark for repository sharing.
- `manifest.json` records dimensions, hashes, palette inputs, and generation settings.

## Safe use

Keep the complete mark visible with clear space around it. Do not stretch, crop, rotate, add effects, or place it over low-contrast content. The artwork must not imply trading advice, guaranteed market accuracy, provider availability, funded settlement, or a deployed service.

## Regeneration

Regenerate through Repo Image Studio, inspect every source and derivative, then validate the full pack before replacing approved assets:

```bash
python3 "$REPO_IMAGE_STUDIO_ROOT/scripts/build_image_pack.py" validate \
  --pack-dir docs/assets/brand
```

Retain source images and the manifest so changes remain reproducible and auditable.
