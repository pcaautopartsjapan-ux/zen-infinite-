# Scope reconciliation — Work candidate vs latest Issue #1 direction

X's existing Draft PR #2 and feature branch were discovered before uploading this candidate. This candidate is isolated on a new Work branch from the original main commit. It neither overwrites nor certifies X's source. W should compare, choose or selectively integrate; do not merge both alternative implementations blindly. The initial branch-creation request targeted the shared feature name before its concurrent commits were noticed; no Work content was written to that branch.

Reference: Issue #1 comment `7580461013`, fetched after development of the original issue's core prototype. That comment adds a richer Dot design direction. This candidate does **not** claim all those additions implemented.

| Direction | Work candidate status |
| --- | --- |
| Visible original top-down combat, four weapons, gear, loot, local NPC market, save, future online boundaries | Implemented source; Node rules/integration evidence only, browser/device acceptance pending |
| Twilight Forest five-minute run, electric-mask Star Core Hunter | Partial visual theme only; no five-minute run/story or electric mask |
| Circular slime charge, linear Moon Fang charge, ranged Mist Spirit, area/line boss patterns | Basic approach/telegraph/contact AI, slime/wolf/guardian only; specific patterns and ranged enemy missing |
| One signature skill per weapon; staff slowing zone | Missing; only basic weapon attacks and dash |
| Light/heavy armor with mobility tradeoff | Missing; armor rarity changes appearance and defensive stats only |
| Evolution traits every 5 tiers, diminishing gains, selectable difficulty | Missing; repeatable BigInt tiers implemented, enemy waves follow kills rather than player level |
| Three star fragments, safe/risky paths, boss tokens, rare-reward guarantee, bestiary hints | Missing |
| Eight rarity names through Infinite | Partial: only 3 prototype rarities implemented |
| Death loses run buffs only | No run-buff system; defeat preserves progression/items and resets arena |
| 5 novice-player targets, real Android/iPhone/PC | Not tested; not acceptance evidence |

Disposition: **CORE PROTOTYPE / HOLD FULL V0.2 ACCEPTANCE**. Existing authorized development remains possible; this report does not turn missing design requirements into approved exclusions. Review first, reconcile with X's active PR, and avoid duplicate redevelopment. No merge/release until scope gaps are resolved or explicitly dispositioned by Owner and W/device gates pass.
