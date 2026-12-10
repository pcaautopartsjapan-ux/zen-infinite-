# Finite V0.2 acceptance gates

Status: REVIEW CANDIDATE / NO MERGE / NO DEPLOY. Owner approval covers development on a separate branch; release is a separate decision.

| Gate | Required evidence before acceptance |
| --- | --- |
| Visible game | Browser screenshot/video shows original player, slime/wolf/guardian and readable HP. Attack motion/projectile and enemy telegraph are visible. |
| Combat | Actual browser movement, sword/spear hit and miss at range, arrow and spell damage, enemy damage, dash cooldown, death/camp recovery; no unresponsive tap. |
| Equipment | Equip all 4 weapons; inspect distinct rendering and attack behavior. Equip higher-rarity armor/charm and verify stats/helmet/body/orb. Level restriction enforced; swapping down at 1 HP does not kill. |
| Progression/loot | Kill awards EXP/gold; a level-up and evolution boundary alter state/appearance. Full inventory does not lose gold/EXP. Deterministic Node cases cover huge BigInt progression; no claim of testing infinity. |
| NPC market | Buy with enough/insufficient gold, sell eligible/equipped items, stale offer, duplicate command and inventory capacity; no negative balance or duplicate item ID. No real money/players. |
| Saves | Reload preserves exact progression and equipped items. Export/import roundtrip; corrupt/unsupported/oversized file rejected without replacement. Corrupt startup recovery cancellation preserves raw data; confirmed recovery then valid import works. Quota/unavailable storage warns; second tab conflict pauses. Single-tab requirement accepted. |
| Pause/input | Inventory/market, tab hide, blur and pointer cancellation stop combat or clear held input. Keyboard and simultaneous touch joystick/attack work. Dialog closes and restores usable focus. |
| Responsive UI | Portrait 360×800 / 390×844, PC 1440×1080 and landscape 844×390: no horizontal overflow, readable menu, reachable controls and no clipped action buttons. Full page scrolling is allowed. |
| Physical devices | Owner/W actually plays Android Chrome, iPhone Safari and PC browser. Record OS/browser/version, orientation and observed result. Emulation is not physical-device verification. |
| Preservation/security | Exact V0.1 byte identity and main unchanged, V0.1 save sentinel retained, no business data/secrets/external requests. |

Do not repeat passed core tests unless source changes or new failures warrant it. Remaining browser/device gates should be one bounded acceptance pass; failures get focused corrections and affected-case retest. W and Owner must accept the candidate before merge or deployment. No automatic handoff is assumed.
