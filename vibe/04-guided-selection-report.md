# Stage 04 — Guided artificial selection report

Base af03e8a (clean local main); authorized by user. Completed four 16-child cohorts, 960 round-robin games, 246 independent benchmark games (1206 new actual matches). All sixteen children per round come exclusively from the preceding top three; no blind mutation RNG or automated selection of parameters. Each candidate records its authored patch and rationale. The original 32 and 64 new contestants are preserved as individual class source and metadata, as well as cohort/result JSON. The final default programs are s4-01 Predator Longstride, s4-07 Shock Lancers, s4-02 Predator Vanguard.

## Files
- tools/selection-strategy.js: local assembly emitters for refueling, checked birth, optional donation, attack-first, cache-and-attack, limited event pursuit, travel bursts.
- tools/selection-cohorts.js: explicit 64 mutation choices, initial parent lineage and previous ranked selection; selection-runner.js: deterministic production-engine tournament, offline observer, worker-thread scheduling; selection-benchmark.js: separate finalist test against all historical entrants plus nine past guided champions; selection-export.js: source archive, final ranked program snapshots and aggregate summary.
- tournament/selection/: four cohort inputs and match logs, decision log, full standings, final champion strategy report, 246-match benchmark, 96 sources indexed.
- src/champions.js, tools/embed-champions.js, index.html, README and tournament docs: final selector defaults and instructions. No engine, VM, map generation, numeric settings or scoring change.

## Evidence and decisions
| Generation | Decisive / 240 | Ranked winners |
|---|---:|---|
| 1 | 54 | s1-03, s1-15, s1-04 |
| 2 | 7 | s2-08, s2-13, s2-12 |
| 3 | 1 | s3-12, s3-09, s3-16 |
| 4 | 6 | s4-01, s4-07, s4-02 |

Finalists went 25–167–0 against the original 32, and 29–216–1 against all 41 holdout opponents. The only defeat was Longstride to Heavy Shock Troops under a fresh seed. Official draws remain dominant. One map per pair and mirrored seats; no claim of universal improvement or statistically isolated causal effects. Ranking remains points, wins, energy differences, population differences, ID. Historical contestants remain archived rather than in subsequent selection rounds or default selectors. The final champions replace old defaults as in previous authorized tournaments; holdout is not used to reorder them.

## Validation
Node v24.24.0. Base: 30/30 tests. After: 36/36 tests, including six new tests covering lineage, all 1206 game outcomes/schedules and per-team sums, exact archive files, final default programs, production-engine replay of one match per new cohort and benchmark, and deterministic diagnostic replay. Historical tuned champion test retains its historical assertions without incorrectly treating those as the current defaults. The original tournament computations and tuned history were preserved. Browser-like DOM smoke passed; actual graphical browser verification remains outstanding due to earlier missing executable.

## Reproduce / use
See tournament/selection/README.md for exact CLI; open index.html to use final champions. For detailed strategy and weakness see tournament/selection/champions.md. All game and tournament operations remain dependency-free. No subsequent evolution or game-balance change.
