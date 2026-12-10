# ZEN SYSTEM — Infinite Evolution V0.2

A Thai-first, offline action RPG prototype for [Issue #1](https://github.com/pcaautopartsjapan-ux/zen-infinite-/issues/1). V0.2 lives in this directory and uses the existing `zen-system-v02` local save. The V0.1 entry point lives at the repository root.

## Explore Twilight Forest

From the repository root, run `python3 -m http.server 8765` and open `http://localhost:8765/v02/`. Use WASD or the arrow keys to move, Space to attack, Shift to dodge and E for the equipped weapon's skill. On touchscreens, use the left joystick and right-side actions together. Stop moving to target the nearest enemy in reach.

Your first kill on a fresh save drops an equippable charm. Follow the stars, collect three star fragments from marked enemies and defeat the Star Root Guardian. The five-minute clock starts on the first move or action and pauses in menus. The hunt menu lets you start the safer or riskier route, choose the next run's difficulty and read drop hints. Risky-path fragments grant a temporary damage boost. The Guardian alternates a dashed circle and a dashed directional lane. Each victory grants a token. Exchange five tokens in the hunt menu for a guaranteed Rare charm.

The sword sweeps, the spear pierces a lane, the bow fires while retreating and the staff places a slowing zone. Light armor improves movement and dodge distance. Heavy armor gives greater defense and HP. Equipped charms appear on the hunter and add attack power. Wearable items have level requirements, and the NPC shop sells gear for earned gold. Evolution uses level and gold, with diminishing stat gains and a trait choice every five steps. Enemies use the selected difficulty independently of player level.

Defeat returns the hunter to the start and removes the temporary boost while retaining collected fragments and persistent progress. XP, inventory, equipped gear, gold, traits, difficulty preference and boss tokens survive reload. Each reload starts a fresh hunt. The eight rarity labels are defined through Infinite. The current playable loot and gear use Common through Epic.

## Review and test

- Run `node --test v02/core.test.mjs` for equipment, shop, progression, old saves, traits, the five-token Rare exchange and directional hit geometry.
- With the server running, execute `CHROMIUM_PATH=/usr/bin/chromium node v02/browser-smoke.cjs` with Playwright resolvable from Node. The suite covers desktop combat, equipment, NPC shop and save/reload, plus two-finger movement/attack, skill, dodge and touch target sizing in Chromium mobile emulation.
- For W's independent review, test on real Android Chrome, iPhone Safari and PC. Record browser/device versions, safe areas, combat/telegraphs, both routes, gear and skill visuals, hunt/reward progression, and save/reload. Record how many of five novice players first kill within 90 seconds and equip an item independently (target 4/5), and how many want a second run (target 3/5).
- Verify the PR diff stays in `v02/`. Canvas artwork is original. The prototype runs without asset downloads or external services.

## Later phases

A future online player market would need server-authoritative inventory and atomic trades, fees, transaction history and reconfirmation after offers change. The current game uses an offline NPC shop and in-game gold. Multiplayer, player trading and an AI backend are outside this prototype.
