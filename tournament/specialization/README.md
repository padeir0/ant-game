# Federation — five-class colony under cheaper reproduction

> Historical stage 07 results. Current game memoryCoeff is 0.03 (stage 08, [Empire](../empire/README.md)); this stage reproduces its original exact Config.SPECIALIZATION profile of 0.3. The Federation programs and costs are unchanged.

## Economics

The only new default game parameters are the quadratic overhead coefficients:
`memoryCoeff` 0.6 → 0.3 (−50%) and `codeCoeff` 0.018 → 0.005 (−72.2%).
The current cost is `ceil(36 + s + 0.3 m² + 0.005 n²)`, where s is body
capacity, m private memory cells and n executable instructions. Coefficients
apply to every birth, not just workers. The full body energy and base fee
remain mandatory. All world, combat, scheduling, instruction fees, population
limits and victory rules are unchanged, including the 64×64 map and 6,000
cycle limit. The original profile is frozen as Config.HISTORICAL.

| Federation class | Body energy | Instructions | Old cost | New cost | Role |
|---|---:|---:|---:|---:|---|
| queen | 8,000 | 204 | 8,786 | 8,245 | Main reproductive center |
| worker | 1,100 | 89 | 1,279 | 1,176 | Gather, share, follow trails |
| scout | 650 | 50 | 731 | 699 | Fast exploration, food marks |
| defender | 2,100 | 128 | 2,431 | 2,218 | Combat, energy caching |
| sub-queen | 3,600 | 168 | 4,145 | 3,778 | Disperse, local reproduction |

All five classes use zero private memory cells; the reduced memory coefficient
is available to future strategies, while the code coefficient drives these
particular cost reductions. Starting queens are placed with full body energy
by the existing initialization rule; the primary queen cannot hatch a copy
of herself. No game-specific privileges, shared global memory or added
instructions are used.

## Strategy

- **Queen:** harvest, inspect local threats, then attempt the repeating brood
  sequence sub-queen, scout, worker, defender, worker, scout; retain 3,400
  energy before a birth and fall back to a cheaper scout if the sub-queen
  threshold cannot be met. Move toward local food when necessary.
- **Sub-queen:** disperse several steps, establish a mobile reproductive
  center, retain 1,200 energy and rotate scout, worker, defender, worker.
  No recursive sub-queen production. Reproduction is parallel and local.
- **Scout:** harvest frequently, inspect diagonal food-bearing tiles, mark
  the current tile with 100 + direction before stepping toward food; roam
  in short bursts otherwise. No attack instructions. Marks are spatial,
  unowned and potentially stale.
- **Worker:** local energetic and threat decisions, repeated harvesting,
  bounded donations to nearby friends and opportunistic attacks. On the
  fallback exploration path, a validated food mark can influence movement
  probabilistically; direct food perception takes precedence.
- **Defender:** attack-first local policy; scan five directions, verify
  enemy presence before a second strike, harvest and cache excess energy
  using deposit. Defenders do not have perfect enemy tracking or an assigned
  queen to escort.

The colony is authored directly in ant assembly by a deterministic generator.
See [colony/](colony/), [challenger.json](challenger.json) and
[tools/specialized-colony.js](../../tools/specialized-colony.js).
The three champions retain their prior worker bytecode and original ranking;
only their queen's cost-dependent hatch threshold is recalculated using the
same reserve. The old/new worker costs are 1349/1232 (Longstride), 2596/2481
(Lancers) and 923/897 (Vanguard). Their immutable old code remains in
optimization/release; the currently selectable versions are in
[champions.json](champions.json) and [recalibrated/](recalibrated/).

## Experiment

Each opponent plays eight deterministic, previously unused holdout maps,
both starting seats, so each comparison contains 16 matched games. All
colonies play the same cheaper economics and initial primary queen capacity
of 8,000. Outcomes use the real game engine: the opponent must lose all
positive-energy ants to lose. Reaching the time limit is still a draw.
Energy differential is diagnostic, not an alternate win condition.

### Default 6,000 cycles: recalibrated opponents

| Opponent | W–D–L for Federation | Mean final energy differential |
|---|---:|---:|
| Predator Longstride | 0–16–0 | +31,860.06 |
| Shock Lancers | 0–16–0 | +26,099.75 |
| Predator Vanguard | 0–16–0 | +34,072.56 |
| Total | 0–48–0 | +30,677.46 |

Mean time-averaged energy differential: +17,550.63. Mean number of active
Federation ants at the finish: 43.02. Every game ended at the cycle limit.

All roles were exercised: 1,124 workers, 1,002 scouts, 559 defenders and
49 sub-queens were born across these games (in addition to the 48 initial
queens). Sub-queens produced 1,431 descendants, while primary queens
produced 1,303 births including the sub-queens. Scouts executed 230,665
ground marks; defenders killed 253 enemy ants. Workers deposited 460,793
energy (including both ground caches and successful direct transfers).
These action totals verify specialization is actually active, not simply a
list of class names.

### Literal original champions (same maps and cheaper costs)

A separate control retained the old queen thresholds as well as old worker
sources: 0–48–0, mean final energy difference +32,109.15. The results
remain draws even if the opposition is not recalibrated.

### Extended 12,000 cycles: diagnostic only

The same recalibrated games and map/seat combinations were replayed with
**only** the match limit doubled; no default rule was changed.

| Opponent | W–D–L for Federation | Mean final energy differential |
|---|---:|---:|
| Predator Longstride | 5–11–0 | +22,473.06 |
| Shock Lancers | 1–15–0 | +6,682.69 |
| Predator Vanguard | 9–7–0 | +28,174.19 |
| Total | **15–33–0** | +19,109.98 |

All 15 wins followed the existing inactivity condition, not an energy
tie-break. Shock Lancers remains the hardest opponent. This is evidence
that Federation's economic advantage can translate into victory, given
more time; it is not evidence of an official win at the default limit.
No further change to the limit or ranking was made. These extended
results are not independent of the primary benchmark.

## Reproduce and inspect

From the repository root, using Node.js:

```sh
node tools/embed-specialized.js
node tools/specialized-tournament.js pilot 8
node tools/specialized-tournament.js benchmark 8
node tools/specialized-tournament.js extended 8
npm test
```

The final argument is the number of parallel workers. The archived pilot
uses two separate maps per opponent, all 12 draws, mean terminal advantage
+29,722.08. The benchmark script writes both control variants. Results:

- [pilot-recalibrated.json](pilot-recalibrated.json) — 12 games.
- [benchmark-recalibrated.json](benchmark-recalibrated.json) — 48 games.
- [benchmark-literal.json](benchmark-literal.json) — 48 games.
- [extended-recalibrated.json](extended-recalibrated.json) — 48 games.
- [costs.json](costs.json) — exact per-class compiled costs.
- Each JSON embeds tested programs, complete parameters, per-match result,
  both teams' energy integrals and metrics, per-class actions and birth
  routes, active-population peaks, and snapshots at 1,000-cycle intervals.

The 156 executed simulations completed without VM faults. The new colony
and corrected former champions are selectable in the browser; Federation
is the fourth option, not a replacement tournament champion. Standard
rules are unchanged apart from the two spawn coefficients. The test suite
checks exact replay, action accounting and browser script wiring.

Limitations: this is one authored multi-role strategy, not a separately
optimized class system. It does not isolate the causal contribution of
scouts, sub-queens, defender specialization or the reduced coefficients
(ablation experiments would be needed). The previous 38-parameter search
remains explicitly on the historical profile; its old checkpoint's code
fingerprint requires the exact previous revision `efa2a1e` to resume.
It has not tuned Federation or certified the current champions under the
new economics. To use the old pilot cache, work in a separate checkout of
that revision; for a new run of the historical optimizer on this revision,
choose a fresh output directory. Actual graphical browser rendering has
not been tested; the simulated-DOM smoke test passes.
