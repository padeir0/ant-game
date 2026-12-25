# Stage 17 — action economy and vector instructions

Base: original stage-13 commit `defcac6b4c23ae491deba5016c68ec314407ff07` with the stage-15 cumulative patch (SHA-256 `8eebd87151c1896e74297378bdaced570300d3a6b8250674d6d669ca07b9c7d5`) and then the stage-16 Watchers patch (SHA-256 `e2fe3ce8b95b302d25e75f073ea9f4be5f5178c99d39b999903ee0f9076bcf54`). Decisions D69–D73.

Scope: VM, assembler, configuration, built-in queen and brood-price migration, UI instruction reference, archived profile/generator compatibility, regression tests and a paired economic diagnostic. No world geometry, eyesight, transfer coefficients, code/memory/eyesight overhead terms, mark duration surcharge, action resolution or scheduling changes. All new vector instructions execute in one cycle. Existing custom queen class declarations and historical definitions are not changed.

`colinear` uses the absolute determinant rather than an angular tolerance; if angular accuracy invariant under vector scaling is required, that would be a different predicate. Suggested future instructions: `dirTo rX1, rY1, rX2, rY2 -> rDir` (map coordinate deltas to the existing nine direction codes), `vecSub` (vector difference), and `clamp` (bound a scalar). None added here.

Verification: run `npm test`; reproduce the diagnostic with `node tools/economy-diagnostic.js --jobs=8`. See tournament/economy/README.md. Stage-16 generator programs still regenerate stage-16 source, and archived games remain reproducible. Use `node tools/watchers-benchmark.js --profile=stage17 --out=tournament/economy/watchers-benchmark.json` for an optional future modern duel study. Author application pending.
