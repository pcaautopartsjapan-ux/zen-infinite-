# V0.2 boundaries and future online structure

The delivered mode is single-player local simulation. No online API, multiplayer, real trading, AI backend, account or subscription has been implemented.

- `src/core.js`: pure progression, equipment, reward and market rules; versioned save codec. State uses decimal strings at the serialization boundary and BigInt internally. `command(state, {id, type, itemId})` returns a result. NPC offers are bound to the current level; stale offers are rejected.
- `src/game.js`: browser input, real-time arena update, original Canvas rendering, DOM menus and local persistence. Fixed maximum frame delta avoids a catch-up simulation after suspension. Resize changes the logical arena to avoid stretching actors. Transient combat state is separate from durable progression.
- `src/style.css`: responsive layout, safe-area padding, keyboard focus and reduced-motion CSS. Arena action animation remains essential gameplay; reduced motion does not disable it.
- No runtime libraries. The Node test harness is synthetic; the optional browser runner is developer tooling only.

For a later online phase, preserve the command/snapshot boundary but replace local authority with a server-owned simulation and transaction store. Add authenticated identities, server-generated unique command IDs, durable unbounded replay policy with explicit expiry, inventory ownership, atomic currency/item transactions, rate limiting, authoritative combat and signed/validated messages. A client-exported save is editable and must never be trusted for online economy or rankings. Existing local deduplication and storage revisions are not sufficient for online concurrency or real-money trading.

Do not add network credentials or business/company data to this public repository. No service-worker/PWA install, offline-first cache, cloud save or deployment configuration is included. A page already loaded can continue playing without gameplay requests; reloading offline is not guaranteed.
