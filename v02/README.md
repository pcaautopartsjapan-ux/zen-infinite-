# ZEN SYSTEM — Infinite Evolution

V0.2 action-RPG **review candidate**, implementing [Issue #1](https://github.com/pcaautopartsjapan-ux/zen-infinite-/issues/1). Not a release. W/browser/device review and Owner acceptance are required before merge/deployment.

This is the **Work candidate** for comparison with X's existing Draft PR #2, not an update to X's branch. Do not merge both competing implementations. Root V0.1 files remain untouched; this candidate lives under `v02/`. Run the commands below from `v02/`. The later Dot design direction is only partially covered; see [explicit scope gaps](docs/SCOPE_GAPS.md). This is not full completion of the latest design brief.

## Play locally

Requires a modern browser and any static HTTP server. No build step, npm runtime dependencies, account, API key or paid service.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080` and choose **เริ่มผจญภัย**. ES modules require HTTP; double-clicking `index.html` via `file://` is not supported. This binds to the current machine only; it does not expose a preview to a phone on the LAN.

- Move: WASD/arrows or left touch joystick. Attack: hold Space or the right attack button. Dash: Shift or ↝.
- Four starter weapons are available under **อุปกรณ์**: sword (arc), spear (reach), bow (arrow), staff (splash projectile). Equipped armor alters helmet/body color; rarity changes helmet/plume; charm changes orbiting orb. Equipment level requirements and stats apply.
- Monsters approach, telegraph and attack. Kills give gold, EXP and probabilistic loot. Inventory holds 80 items; gold/EXP still accrue at capacity. NPC market buys/sells locally, with no money or real player trading.
- Every 10 gained levels raises the evolution tier and changes cloak/aura. Levels/EXP/gold/stats use BigInt. There is **no designed level/evolution cap**; this is not literally infinite storage: imported saves have a 1,024-digit per-number and 200 KB file guard, finite memory and a finite item-ID counter.
- Pause, inventory, market, hidden tab and app switching suspend combat. Defeat restores health at camp without losing items. Save/reload restores progression/equipment, not the transient enemy positions, projectiles or HP; HP refills and a new arena starts on load.

## Preserve V0.1

`main` is unchanged. `v01/index.html` is the exact original V0.1 file from commit `3bace027f6db5c13c84a465d3e75de0a1fab7b94` (blob `a15fb0e4c75032aefe4636c07498ddf12325b706`). Open `/v01/` to use it. V0.1's `zen-v1` storage key is never read, migrated or overwritten by V0.2. V0.2 uses `zen-system-v02`. Saves are origin-specific: changing hostname/port creates a different storage location.

## Save safety

Automatic saves run after rewards/equipment/trades, every 10 simulation seconds, and on page hide. The save menu supports JSON export/import. Keep exported copies: clearing browser storage, private mode or quota limits can lose local saves. Storage errors are visible and export remains available. Invalid saves are held rather than overwritten; explicit confirmed recovery offers a raw copy first. Confirm that the copy was downloaded before replacing an invalid save.

Use **one game tab**. Revision checks/storage events detect many conflicts and pause writing, but localStorage does not provide atomic cross-tab compare-and-swap. It does not guarantee simultaneous-writer exclusion. The 64-command deduplication window is only a local UI safeguard, not a financial or server-side idempotency guarantee.

## Validation

`npm test` runs dependency-free Node core and synthetic-DOM integration tests. These are not browser acceptance. `npm run test:browser` is an optional Playwright runner against the local server; provide Playwright plus its official Chromium binary first. `CHROMIUM_PATH` may select an already-installed compatible binary. The current development environment could not run it; see [test evidence](docs/TEST_EVIDENCE.md).

See [W handoff](docs/W_REVIEW_PACKET.md), [architecture](docs/ARCHITECTURE.md) and [acceptance checklist](docs/ACCEPTANCE.md). All graphics are original Canvas geometry; no external fonts, assets, CDNs, analytics or network gameplay calls.

