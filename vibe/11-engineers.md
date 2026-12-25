# Stage 11 — Engineers
Base: 15650ae, clean assistant-maintained local repository. Authority: user request to add the sixth colony, Empire-like strategy, builder earthworks and priority worker food support.

## Scope and acceptance
- Add one selectable six-class colony. Retain Empire's scouting, legionary and bounded-memory reproductive/foraging strategy. Add Builder using the existing build instruction.
- Open selected blocked travel lanes and build local defensive/perimeter walls from existing sand; avoid deliberately burying energy, avoid unaffordable construction.
- Workers prioritize adjacent requests from builders and reproductive ants while retaining a self-reserve.
- Preserve the engine, VM, configuration, five previous modern policies and all archived reports. No global state or new instruction, no automated strategic optimization.
- Test class assembly, reproduction, both construction paths, refueling, stale/hostile message rejection, UI selection, archival replays and real mirrored games on all three maps.

## Files
New: src/engineers.js, tools/engineers-colony.js, tools/engineers-benchmark.js, tests/engineers.test.js, tournament/engineers/. Integrate via colony factory, script loading and a builder marker; adjust the stage-10 benchmark/test entry point to explicitly use the original five; export the existing Empire brood generator without changing its output.

## Delegated choices
Body size, private memory budgets, local request protocol, spawn rotation and resource gating, construction heuristics and smoke-match schedule are implementation choices, not changes to the existing game rules. See the stage report for exact values and limitations.
