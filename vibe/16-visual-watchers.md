# Stage 16 — visual perception and Watchers

Base: original stage-13 commit `defcac6b4c23ae491deba5016c68ec314407ff07` plus `15-free-economy.patch` (SHA-256 `8eebd87151c1896e74297378bdaced570300d3a6b8250674d6d669ca07b9c7d5`). Decisions D63–D68 in spec; wall transparency and blind-by-default confirmed by author.

Scope: configuration, assembler, VM, engine event and message delivery, editor/debug presentation of the new directive/queue shapes, Engineers source migration, Watchers assembly, archived profile/generator compatibility, focused regression tests and benchmark. No new dependencies, map geometry, action fees, touch semantics, birth body energy, or chemical mark changes.

Use `node tools/migrate-visual-engineers.js` and `node tools/watchers-colony.js` to regenerate candidate source (only intentionally), `node tools/embed-visual.js` to embed editable sources, and `node tools/watchers-benchmark.js --maps=2 --seed=watchers-holdout-v1` to reproduce the independent mirrored games. See tournament/watchers/README.md for results and caveats. Acceptance: tests and conservation pass; inspect actual Watchers relays and compare against six opponents. Author application pending.
