# Stage 13 — free computation and match statistics

Base: 4a97e541ea3fec6f7c65ed4f902f77f9d3949548 (main, clean).
Authority: user request; spec D49–D53.

## Scope and contracts
- Modern `mov` and arithmetic/math base fees default to zero, configurable to nonnegative integers; other and legacy fees remain positive and unchanged.
- Keep one instruction per global cycle, coma, fault handling, transactional evaluation, and world actions unchanged.
- `Simulation.stats().instructionFees` and `snapshot().instructionFees` are fresh copies of two opcode-to-fee maps; their sum equals `metrics.fees`. Record actual charges before IP advance; additional spawning overhead remains separate. Existing `metrics` shape is preserved for archive replays.
- Replace editor text toggle with directional arrows and accessible labels. Render same-team ants with class-independent radius and intensity based on immutable size; preserve direction, selected, and coma states.
- Stats uses one row per opcode (A, B, total) and shows additional spawn overhead. Restart clears counters.
- Preserve old configuration as `Config.TERRAIN_HISTORICAL`. Stage 10/11 benchmark tools and tests use this named profile; no archive data, built-in sources or game strategy is rewritten.

## Ownership and validation
Allowed paths: src/config.js, src/engine.js, src/app.js, src/ui.js, index.html, style.css, tests/instruction-fees.test.js, tests/ui-smoke.test.js, tests/ui.test.js, tests/terrain.test.js, tests/engineers.test.js, tools/terrain-benchmark.js, tools/engineers-benchmark.js, README.md, vibe/spec.md, vibe/plan.md and this briefing.
Check `npm test` at base and after applying the patch to a clean checkout. Verify actual browser layout if available; otherwise explicitly record that pending check. No changes to VM op semantics, reproduction equations, colony strategies, archives, dependencies, or benchmark outcomes.
