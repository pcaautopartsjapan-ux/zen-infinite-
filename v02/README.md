# ZEN SYSTEM — Infinite Evolution V0.2

A Thai-first, offline action RPG prototype for [Issue #1](https://github.com/pcaautopartsjapan-ux/zen-infinite-/issues/1). V0.2 lives in this directory and uses the existing `zen-system-v02` local save. The V0.1 entry point lives at the repository root.

## Explore Twilight Forest

From the repository root, run `python3 -m http.server 8765` and open `http://localhost:8765/v02/`. Use WASD or the arrow keys to move, Space to attack, Shift to dodge and E for the equipped weapon's skill. On touchscreens, use the left joystick and right-side actions together. Stop moving to target the nearest enemy in reach.

Your first kill on a fresh save drops an equippable charm. Follow the stars, collect three star fragments from marked enemies and defeat the Star Root Guardian. The clock measures 300 elapsed seconds of active play from the first move or action. Open menus and a hidden tab pause the clock. The hunt menu lets you start the safer or riskier route, choose the next run's difficulty and read drop hints. Risky-path fragments grant a temporary damage boost. The Guardian alternates a dashed circle and a dashed directional lane. Each recorded Guardian victory grants a token. Exchange five tokens in the hunt menu for a guaranteed Rare charm.

The sword sweeps, the spear pierces a lane, the bow fires while retreating and the staff places a slowing zone. Light armor improves movement and dodge distance. Heavy armor gives greater defense and maximum HP. Swapping armor preserves current HP up to the new maximum. Equipped charms appear on the hunter and add attack power. Wearable items have level requirements, and the NPC shop sells gear for earned gold. Evolution uses level and gold, with diminishing stat gains and a trait choice every five steps. Enemies use the selected difficulty independently of player level.

Defeat returns the hunter to the start and removes the temporary boost while retaining collected fragments and persistent progress. XP, inventory, equipped gear, gold, traits, difficulty preference and boss tokens survive reload. Each reload starts a fresh hunt. The eight rarity labels are defined through Infinite. The current playable loot and gear use Common through Epic.

### Local save and recovery

The game uses browser storage scoped to the site's origin. For persistence, open the game on localhost or HTTPS in a browser with Web Locks. One V0.2 tab holds the exclusive save lock. A second tab can play with temporary progress. To take over, close the writer and use **โหลดเซฟล่าสุด** (load latest save) in the second tab. The game reads the latest revision after it acquires the lock. Reload discards temporary progress. Progress is also temporary when the browser cannot verify exclusive write access or writing fails. The save status and reward messages identify temporary play. Close earlier V0.2 builds before opening this one, since those builds do not participate in the lock.

Valid legacy V0.2 saves load directly. For a corrupt or unsupported save, **จัดการเซฟ** (manage save) allows you to download the original data. Starting a new save requires that export step, a separate confirmation and the exclusive lock. Unreadable saves stay untouched. The V0.1 save uses a separate key.

Saved integer fields have the technical range 0 through 9,007,199,254,740,991, with level starting at 1. Transient XP calculations use exact arithmetic. A command whose result is outside the supported range is rejected before updating progress. There is no designed progression cap.

## Review and test

- Run `node --test v02/*.test.mjs` for equipment, shop, progression, traits, the five-token Rare exchange, hit geometry, save protection, integer boundaries and the hunt clock.
- With the server running, execute `CHROMIUM_PATH=/usr/bin/chromium node v02/browser-smoke.cjs` and `CHROMIUM_PATH=/usr/bin/chromium node v02/browser-regression.cjs` with Playwright resolvable from Node. The first suite covers the retained desktop and three touch layouts. The corrective suite covers save recovery and competing tabs, armor HP, reward and pickup outcomes, and clock behavior at two simulated frame rates. Set `ZEN_SCREENSHOT_DIR` to an evidence folder to retain screenshots. Set `ZEN_TEST_URL` if using a different loopback port.
- For W's independent review, test on real Android Chrome, iPhone Safari and PC. Record browser/device versions, safe areas, combat/telegraphs, both routes, gear and skill visuals, hunt/reward progression, and save/reload. Record how many of five novice players first kill within 90 seconds and equip an item independently (target 4/5), and how many want a second run (target 3/5).
- Verify the PR diff stays in `v02/`. Canvas artwork is original. The prototype runs without asset downloads or external services.

## Later phases

A future online player market would need server-authoritative inventory and atomic trades, fees, transaction history and reconfirmation after offers change. The current game uses an offline NPC shop and in-game gold. Multiplayer, player trading and an AI backend are outside this prototype.
