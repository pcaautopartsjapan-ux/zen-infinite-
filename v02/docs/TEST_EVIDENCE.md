# Development evidence — 2026-12-10

## Observed in this development environment

- `evidence/node-tests.txt`: genuine output of the final `npm test` run. Core tests verify rules, codec, market invariants, XP boundaries beyond Number.MAX_SAFE_INTEGER and the 1-HP equipment correction.
- Synthetic-DOM integration runs the real `game.js` simulation with fake DOM/input/storage and a no-op Canvas: combat kills/rewards, equipment command, modal pause, revision-conflict refusal, corrupt-save recovery cancellation/confirmation, save state and V0.1 sentinel preservation. This is **not browser/UI/runtime-device certification**.
- `evidence/arena-render-node.png`: renderer-only preview using the actual Canvas draw code with `@napi-rs/canvas` in the synthetic Node harness. Visually inspected for visible original player/monsters/scenery. It is **not a browser screenshot**, does not render HTML/CSS and is not evidence of mobile layout or actual touch.
- `evidence/source-manifest.json`: SHA-256/length inventory of candidate source/docs/tests and preserved V0.1. Hashes prove included bytes, not execution provenance.

## Browser limitations — BLOCKED / NOT VERIFIED

The installed Playwright library had no matching Chromium, WebKit or Firefox executable. The system `/usr/bin/chromium` wrapper points to an absent binary. An attempt to obtain the official Playwright Chromium headless shell received HTTP 403 and was stopped. No alternate download route, proxy or permission workaround was used.

Cloud Browser could not open the local test server and reported a URL policy denial; that browser activity was stopped. No public preview was deployed to work around the denial.

Accordingly: actual browser rendering, CSS layout, animation timing, touch/keyboard interaction in a browser, Android Chrome, iPhone Safari and PC gameplay remain **NOT VERIFIED**. `tests/browser.mjs` is supplied for a later authorized environment with a working browser. No browser results or fabricated device screenshots are included.

## Separate review

A separate reviewer within this development session performed static review only and found a 1-HP down-equipping edge case and missing corrupt-save recovery. Both were corrected and covered by focused Node tests. This does not constitute automatic delivery to the user's external Work chat or Owner acceptance. See W packet for remaining gates.
