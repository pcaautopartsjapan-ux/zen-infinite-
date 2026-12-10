# ZEN SYSTEM — Infinite Evolution V0.2
Prototype for Issue #1. The original V0.1 stays at the repository root; V0.2 is self-contained in this directory and writes only the `zen-system-v02` local-storage key.

## Play or review locally
From the repository root, run `python3 -m http.server 8765` and open `http://localhost:8765/v02/`. Use the on-screen joystick and attack button, or WASD/arrows, Shift to run and Space to attack. Stop moving to aim at the nearest enemy in range. Move over dropped crystals to collect them. Open the equipment, market, or evolution panel to pause battle.

You start with a sword, coat and enough gold to buy the bow. Sword slashes a broad arc, spear has longer reach, and bow and staff fire distinct projectiles. Armor and accessory choices change stats and the character on the field. Wearable items have level requirements; repeatable evolution uses level and gold, without a design cap. A defeat respawns the player without clearing inventory or progress. Combat positions, uncollected drops and HP are session state; progress and equipped gear survive a reload. The local save is separate from V0.1, is not a cloud backup, and cannot sync across devices.

## Independent review checklist
- `node --test v02/core.test.mjs`: gear requirements, buy/sell guard, XP and evolution, loot, save validation and storage failure.
- Optional browser suite: install Playwright and Chromium in your test environment, run the local server, then run `node v02/browser-smoke.cjs` with Playwright resolvable from Node (or set `NODE_PATH`); `CHROMIUM_PATH` can select an installed browser.
- On real Android Chrome, iPhone Safari and desktop, check movement, simultaneous move/attack, menu pause, no inadvertent scrolling while playing, no horizontal overflow, and equipment/loot/level/save-reload. Check all four weapons, all three slots, evolution, and loss/restart. Save screenshots and browser/device versions with the review.
- Check that the PR touches only `v02/`; compare the root `index.html` to main. Do not merge, deploy, or treat device emulation as real hardware validation.
- Canvas drawings and UI were constructed for this prototype; no external images, game assets, packages or requests are needed at runtime.

## Online boundary
The game UI calls a local state/command adapter. Local state is untrusted and may be edited by the player. The future server must own authoritative combat and inventory/economy writes; clients would send input intent, not reward amounts, and a server would validate permissions and transactions. No server, live multiplayer, player-to-player trades, real currency or AI service is implemented. The current market is a local NPC shop.
