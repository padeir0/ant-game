# Stage 15 — solo tuning for free comparisons, random draws and self queries

The cumulative patch targets stage-13 commit `defcac6b4c23ae491deba5016c68ec314407ff07`. It includes stage 14 (all-sand Maze, the original solo tuning and archives) and stage 15. All three compared policies use exactly the same stage-15 economy, world and seed within each paired trial.

## Cost changes

Eight more instructions now cost zero: `set-l`, `set-ge`, `set-le`, `set-e`, `set-ne`, `rand`, `position` and `energy` (all formerly 1). `set-g`, `goto`, register moves and arithmetic were already zero. Each operation still uses one cycle; movement, harvest, attacks, communication, building, spawn fees and the quadratic spawn formula are unchanged. Positive per-op overrides remain supported. `Config.SOLO_HISTORICAL` freezes the stage-14 fee profile; historical terrain profiles retain mixed-wall Maze. New Maze remains 100% sand.

## Policy changes

All six defaults retain their class identities, sizes and memory budgets. The eight enemy checks use direct free equality, positive nearby food branches avoid redundant comparisons, and unbiased random selection excludes the stay direction. The navigation loop samples coordinates before and after a short move group; if no progress occurs, a new uniformly sampled heading is chosen inside the burst. It stops hungry travel as soon as it sees ground food on the current tile. Bounded group counts ensure the ant returns to harvest, combat and brood decisions. Failed moves are still charged. No global map oracle or changes to VM behavior were introduced. Brood thresholds are recalculated against actual assembled child prices, including code/memory overhead, with reserves. Worker scout-recruit thresholds keep an affordable travel reserve. Engineers keep the existing construction and prioritized refuel protocol, replacing branch-only tag subtraction with free explicit inequality; builders themselves have the same instruction count.

| Colony | Candidate | Full/hungry move budget | Group size | Queen/subordinate reserve target |
| --- | --- | ---: | ---: | ---: |
| Longstride | h | 40 / 20 | 5 | 3500 / 800 |
| Shock Lancers | h | 40 / 20 | 5 | 3500 / 800 |
| Vanguard | j | 32 / 24 | 4 | 2000 / 650 |
| Federation | h | 40 / 20 | 5 | 3500 / 800 |
| Empire | j | 32 / 24 | 4 | 2000 / 650 |
| Engineers | g | 28 / 16 | 4 | 2900 / 650 |

Reserve targets are clamped for expensive otherwise-unaffordable child slots; Engineers' governor reserve is at most 650. A reserve target is not an energy threshold: the exact child cost is added. In the selected Engineer policy, champion-only provisioning is not injected. Editable sources live in `colonies/<id>/`; the embedded browser module is `src/solo-free.js`. `Colonies.preSoloBuiltins()` retrieves original programs; `Colonies.stage14Builtins()` retrieves stage 14; `Colonies.builtins()` retrieves the new defaults.

Ten candidate families (short ballistic, direction-checked, first-step probes and grouped progress checks) were evaluated on one training map seed in each preset/one starting seat, then shortlisted candidates were compared on a second training seed/opposite seat. The search used equal-weight net depletion fractions as the primary score, with survival and movement/coverage as diagnostics. Nine candidate/preset combinations were omitted because scout recruitment could not retain a 90-energy travel reserve after code expansion. `training-summary.json` contains 243 actual successful training trajectories, including 18 stage-14 baseline trajectories, 171 initial candidate trajectories, and 54 confirmation trajectories. Every selected candidate survived all six training runs. Finite search, not exhaustive optimization.

## Independent holdout

`benchmark.json`: 216 genuine solo trajectories, 72 per policy version (six colonies × three maps × two previously unused seeds × both legal starting sites). The harness uses the production simulation and one starting queen, replacing only match termination with real extinction or the unchanged 24,000-cycle cap. No dummy opponent. Net energy = initial ground energy minus remaining ground energy; gross harvest can include redeposited energy. Equal-weight mean fractions prevent Rich Cave from dominating the tuning objective. The engine checks conservation (starting energy + net = final ant energy + fees + spawn overhead) and per-opcode fee reconciliation. No VM faults in any holdout run.

| Metric | Original | Stage 14 | Stage 15 |
| --- | ---: | ---: | ---: |
| Net ground energy removed | 14,929,908 | 19,578,168 | 20,848,003 |
| Mean depletion fraction | 41.51% | 62.61% | 66.45% |
| Survived to cap | 63/72 | 72/72 | 72/72 |
| Final awake ants (sum) | 747 | 3,208 | 3,870 |
| Gross harvest | 15,106,398 | 19,641,408 | 20,924,563 |
| Final ant energy | 946,047 | 2,966,667 | 3,763,484 |
| Successful movement | 63.57% | 27.00% | 42.83% |
| Successful moves | 1,285,521 | 3,794,083 | 6,442,910 |
| Visited tiles (sum) | 94,736 | 174,676 | 186,941 |
| Sand relocations | 73 | 71 | 32 |
| VM faults | 0 | 0 | 0 |

Net removed rose **39.6%** vs original and **6.5%** vs stage 14, all under identical new fees. All six equal-weight colony depletion means increased.

### Mean depletion by colony

| Colony | Original | Stage 14 | Stage 15 | Change vs stage 14 (pp) |
| --- | ---: | ---: | ---: | ---: |
| Longstride | 30.67% | 57.63% | 61.70% | +4.07 |
| Shock Lancers | 19.78% | 51.42% | 55.31% | +3.89 |
| Vanguard | 23.99% | 63.29% | 65.83% | +2.54 |
| Federation | 59.41% | 68.64% | 75.13% | +6.49 |
| Empire | 63.74% | 68.82% | 74.75% | +5.93 |
| Engineers | 51.48% | 65.85% | 65.96% | +0.11 |

### Mean depletion by map

| Map | Original | Stage 14 | Stage 15 |
| --- | ---: | ---: | ---: |
| rich-cave | 55.20% | 71.27% | 76.28% |
| desert | 51.13% | 89.89% | 96.36% |
| maze | 18.21% | 26.66% | 26.71% |

### Map-specific comparisons: Stage 14 → Stage 15

| Colony | Rich Cave | Desert | Maze |
| --- | ---: | ---: | ---: |
| Longstride | 56.8% → 62.4% | 91.7% → 97.8% | 24.4% → 25.0% |
| Shock Lancers | 45.0% → 46.7% | 82.7% → 96.6% | 26.5% → 22.7% |
| Vanguard | 72.3% → 68.2% | 89.6% → 99.1% | 28.0% → 30.3% |
| Federation | 83.0% → 95.1% | 95.7% → 98.2% | 27.2% → 32.1% |
| Empire | 87.8% → 95.2% | 91.0% → 97.0% | 27.6% → 32.1% |
| Engineers | 82.7% → 90.2% | 88.6% → 89.6% | 26.2% → 18.1% |

### Secondary duel diagnostic

Against the stage-14 version of the same colony (one unused seed per map, both seats, new fees), stage 15 won **5**, drew **27**, and lost **4** of 36 actual matches; all 12 Maze games drew. This is not evidence of robust competitive superiority. The results are in `duels.json`. The scope of tuning was solo acquisition, not optimizing head-to-head combat.

### Limitations

The stage-15 depletion gain does not prove stronger head-to-head play. Mean Maze depletion barely changed; Engineers dropped from 26.2% to 18.1% on Maze while improving overall (+0.1 percentage point), and Maze sand relocations by Engineers fell from 67 to 30. Shock Lancers also regressed on Maze, and Vanguard regressed in Rich Cave (its raw net resource total fell while its equal-weight normalized average rose). No other colony/preset average regressed relative to stage 14. Original policies can still be better on an individual map; 100% sand is not 100% accessible food. Free instructions still consume cycles, and move attempts still consume energy. While success improved significantly from 27.0% to 42.8%, it remains below the original 63.6%. The sample is small; further maze-specific builder and route tuning remains worthwhile.

## Reproduce (Node.js, no dependencies)

From the repository root:

```sh
node tools/free-policy-tuning.js h h j h j g # regenerate selected assembly from stage-14 archive
node tools/embed-free.js # after manual source edits
node tools/solo-benchmark.js --profile=free --maps=2 --seed=free-holdout-v1 --out=/tmp/free-replay.json
node tools/solo-duels.js --profile=free --against=stage14 --seed=free-duel-v1-0 --out=/tmp/free-duels.json
npm test
```

The default benchmark profile remains `stage14` for existing archive commands. Use `--profile=free` for the new costs with `--variants=before,stage14,after` (default for free profile). The raw archive records exact config, role populations, metrics, per-opcode costs, logs and 4,000-cycle snapshots. The current data and all archived profiles are retained to make the distinction between improvements caused by code and improvements caused by fee changes explicit.
