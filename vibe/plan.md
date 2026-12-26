# Ant Game — MVP implementation plan
Scope: user approved the specification and explicitly authorized creation of this local repository and delivery as a TAR archive.

1. Assemble class programs, validate tuning configuration, define the bounded VM.
2. Implement seeded Perlin map generation, connected placement and deterministic two-phase simulation.
3. Implement built-in strategies, standalone browser UI, editable class files and reference.
4. Test language, map, simulation, and browser interaction; report results and package the verified repository.

Decisions: use browser-compatible classic JavaScript modules (IIFE/CommonJS dual export) so index.html can be opened directly from disk. No runtime dependencies, build step, backend, or arbitrary JS execution. Use the specification's proposed defaults for the MVP; record actual choices in README and the implementation report. Node's built-in test runner is for development only.

## Current state
All four planned implementation stages completed. Core tests and simulated-DOM UI smoke passed (21/21). Browser rendering validation remains pending due to the missing executable. See 01-mvp-report.md and 01-mvp-checkpoint.md. The user's requested delivery is an archive containing the initialized repository, not a patch to an external repository.

## Authorized extension: evolutionary tournament
Completed two mirrored 16-colony tournaments (480 matches total), selected the top three generation-two candidates using declared tie-breaks, and embedded them as default colonies. All matches were official draws. See tournament/README.md and 02-tournament-report.md for the outcomes and reproducible workflow. Core engine unchanged; 25 tests passed. Actual browser rendering remains pending.

## Authorized tuning and replay
Completed the 64×64 resource/combat tuning and active-ant victory condition. Replayed all 480 historical matchups with fixed colony programs and identical seed/seat assignments. The top three changed to G2-14, G2-13, and G2-09; 110 games had decisive outcomes. Both historical and tuned data retained, and new defaults embedded. All 30 tests passed; actual browser check remains pending. See 03-tuning-replay-report.md and tournament/tuned/README.md.

## Authorized guided selection (stage 04)
Four successive 16-new-contestant cohorts completed (960 matches), using the prior tuned champions to begin, manually reasoned strategy changes after each cohort, unchanged game engine and configuration, complete per-match action totals and periodic snapshots. Separate 246-match holdout against 32 historical entrants and nine earlier guided champions. All 96 contestant sources retained and final three embedded as defaults. See 04-guided-selection.md, 04-guided-selection-report.md, and tournament/selection/champions.md. All 36 tests passed; actual browser rendering remains pending.

## Authorized automatic parameter optimization (stage 05)
Implemented 38-parameter registry, deterministic bounded-neighborhood ascent, checkpoint and cache, separate holdout evaluation, with official tournament fitness and optional wins-first. Pilot of 36 parameter vectors = 432 training games + 72 holdout games; all training scores improved, but all three explicitly budget-exhausted rather than converged. Existing defaults, rules and archive remain unchanged. See 05-parameter-optimization-report.md and tournament/optimization/README.md. All 42 tests passed, and the copy-resume check reused all 12 cached records. Full search is available via npm run optimize, not yet executed to convergence.

## Final repository release (stage 06)
User authorized shipping the best-found tuned pilot candidates as the three default colonies; frozen release snapshot, separate prior guided programs, original tournament records and all previous reports preserved. See FINAL-REPORT.md and 06-final-release-checkpoint.md. No new matches or changes to the optimizer/game rules in this stage. 44 automated tests passed. Local optimum remains unverified (budget-exhausted), graphical browser check pending.

## Specialized colony and cheaper reproduction (stage 07)
Changed only the two quadratic spawning coefficients; retained the previous profile for exact archived reproduction. Authored five roles, recalibrated champion hatch thresholds, completed 156 actual engine matches (including the extended diagnostic), embedded Federation as a fourth option. All 49 automated tests passed. See [stage report](07-specialization-report.md) and [strategy and benchmarks](../tournament/specialization/README.md).

## Memory-enabled Empire (stage 08)
Only memory coefficient reduced to 0.03. Stage 07 profile preserved as SPECIALIZATION. Implemented five memory-using classes and 60 logged games: pilot, mirrored default benchmark, extended diagnostic and cost-matched navigation ablation. Empire is the fifth playable option. All 57 automated tests passed. See [strategy and benchmarks](../tournament/empire/README.md) and [report](08-empire-report.md). Actual browser rendering pending.

## Full playable-colony round robin (stage 09)
Ran all ten pairings of the five current built-ins on eight fresh maps, both
seats; 160 real trajectories evaluated at both 6,000 and 24,000 cycles.
Standard: Shock Lancers first, 1 decisive game of 160. Extended: Federation
first with 148 points, Empire second with 144, 135 decisive of 160.
No policy or game changes. See [round-robin reports](../tournament/round-robin/README.md).
61 automated tests passed, including independent engine replays of all ten
standard pairings and one extended match.

## Map presets and terrain construction (stage 10)

Implemented three seeded map presets, distinct raw energy/structural tag observations, movable sand with larger-first build arbitration and configurable cost/minimum size, duration-priced expiring ground marks, a 24,000-cycle default, and migration of all five playable programs. Preserved every archival source/config/report and replayed archive regression tests. Ran a 60-match mirrored exploratory benchmark (one map per preset). See [terrain report](../tournament/terrain/README.md). No new build-oriented colony tactics or map-specific tuning were attempted.

## Engineers (stage 11)

Added the sixth built-in with the existing Empire role family, a Builder using sand relocation for passage clearing and local defensive/perimeter walls, and priority coordinate-based refueling requests for builders and brood ants. The engine and rules are unchanged, as are the archived five previous policies. Preserved the 30-game pilot and executed a revised 60-game mirrored comparison against all five previous colonies across all maps. See [Engineers report](../tournament/engineers/README.md) and [briefing](11-engineers.md). No global navigation, map-specific oracle, or tuning to a proven maximum. Browser-rendered validation remains pending; DOM tests pass.

## Revised split-editor interface (stage 12, replaces previous UI patch)

User authorized a map camera, editor occupying at least half the desktop, click-to-inspect with global-cycle stepping, and syntax highlighting. See D44–D48 in spec and [briefing](12-editor-debug.md). Implement as one dependency-free browser UI patch on the original stage 11 commit. Keep all existing match and editor capabilities. Verify deterministic global-cycle stepping, camera inverse mapping, read-only debugging, source snapshot isolation, syntax escaping, and regression suite. Actual browser layout remains a separate acceptance check if unavailable.


## Free computation and match statistics (stage 13)

Current base: 4a97e541ea3fec6f7c65ed4f902f77f9d3949548 (main, stage 12 layout applied). User authorized free arithmetic and register moves, compact collapse/expand arrows, size-based ant glyphs, and opcode energy-spend statistics. See D49–D53 in spec and [briefing](13-free-computation.md). Preserve all existing colony policies, simulation timing, action fees and historical benchmark configurations. Test the new modern defaults, actual fee accounting, UI interactions, and replay suite. Deliver a patch against the base; application and acceptance remain the user's decision.

## Solo resource-acquisition tuning (stage 14)

Base: `defcac6b4c23ae491deba5016c68ec314407ff07` (main). User authorized retuning all six default colony policies to improve single-colony resource acquisition and survival under the current fee schedule, plus all-sand Maze walls (D56–D59). Scope: assembly programs, map preset, a solo benchmark and archival replay compatibility; unchanged engine, VM, physics, transfer rates, reproduction formula, costs and rules. See [briefing](14-solo-tuning.md), [benchmark data and reproduction](../tournament/solo/README.md). Historical source exports remain accessible by `preSoloBuiltins()`. Delivery is a patch for the author to apply and review, not an applied change to their repository.

## Free comparisons and self queries (stage 15)

Base remains `defcac6b4c23ae491deba5016c68ec314407ff07`; this stage replaces the separate stage-14 delivery with a cumulative patch. D60–D62: add the eight zero-fee opcodes, preserve historical configurations, tune six policies using free comparisons, random draws and coordinates, and benchmark original, stage-14 and current policies on the same new-economy worlds. See [current benchmark](../tournament/solo-free/README.md). No engine physics or timing changes.

## Visual movement sensing, broadcasts and Watchers (stage 16)

D63–D68: replace tile events with successful movement sightings; add class-specific cubic eyesight fees, receiver-range visual broadcasts, Engineer migration, and a seventh policy with long-range coordination. Keep legacy profiles and exact stage-15 archives. Base is the stage-15 cumulative patch applied to `defcac6b4c23ae491deba5016c68ec314407ff07`; new delivery is incremental. Implementation and benchmark details: [briefing](16-visual-watchers.md), [Watchers report](../tournament/watchers/README.md). Author acceptance pending.

## Action economy and vector operations (stage 17)

D69–D73: update action base fees, free memory access, double built-in queen size, implement five free one-cycle vector opcodes; mechanically update reproductive price checks, keep archive profiles and sources exact. Incremental patch after stage 16. See [briefing](17-economy-vectors.md) and [diagnostic](../tournament/economy/README.md). The diagnostic is not a tuning campaign; policy optimization and variable instruction latency remain separate work. Author acceptance pending.

## Native navigation opcodes and sequential policy retuning (stage 18)

D74–D80: add three zero-fee native instructions without variable latency; freeze stage-17 sources/profile; tune solo acquisition/survival before versus combat, select frozen policies, evaluate both generations on independent paired solo/round-robin holdouts and cross-generation direct matches. See [briefing](18-competitive-retuning.md), [report](../tournament/competitive/README.md) and raw data/selection therein. Incremental patch after stage 17. No engine ordering, costs, movement semantics or game-termination changes. Author acceptance pending.

## Extended round robin (stage 19)

D81–D82: 32,000-cycle default, exact stage-18 policies and fees, two matched holdout seeds, mirrored seats on all three maps; compare new tournament to old 24,000-cycle results. See [briefing](19-cycle-tournament.md) and [tournament](../tournament/cycle-32000/README.md). Incremental on stage 18. Author acceptance pending.


## Military/resource victories and diagnostic experiments (stage 20)

D83–D85: update match termination and UI, preserve old profiles and data; compare stage-19 rescoring and measured passive, extended, smaller, close-spawn and wall-removal controls. See [briefing](20-victory-experiments.md) and [report](../tournament/victory-experiments/README.md). Incremental after stage 19. No policy changes or permanent diagnostic world changes. Author application/acceptance pending.

## Stage 21 — campaign implementation

Base: `76f07b912e85fa4e7efb1f60296ae71805e6079b` (main, clean; stage 20
and proposed campaign calibration included). Authorized by the author's
request to implement [21-campaign-design.md](21-campaign-design.md).
D86–D90: exact archived arenas and opponents, solo/duel goals, shared
campaign evaluator and local progression, default browser campaign plus
separate sandbox, deterministic CLI. Scope and acceptance: stage 21 in
[spec.md](spec.md); non-goals unchanged from the design. No changes to the
engine, VM, config defaults, built-in roster, or historical archives.
Implementation and validation are recorded in the stage-21 report and
checkpoint. Author acceptance and human/AI playtesting remain pending.
