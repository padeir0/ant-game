# Campaign — 13 levels from first harvest to final confrontation

**Status: PROPOSED; calibrated design and exact map fixtures, not integrated into the game.**

Base: stage 20, verified patch SHA-256 666ba65f419e6005dcb55cdbec0047eca783a896060fefb6152348e6c8426ad8. The existing project was not edited. The accompanying calibration archive includes exact initial map grids, passive opponent source, measured games and runnable diagnostic prototypes.

## 1. Campaign contract

Thirteen single-match levels, played in order. The player is a colony programmer, human or AI: write assembly, compile, run the level, inspect the results, revise, and retry. Carry the same editable source definitions to the next level; reset the world, energy, ant population, memory, registers and queues on every attempt. The player's initial queen is a size-16,000 body with 16,000 energy; enforce that size in campaign mode so starting energy and queen transfer capacity cannot be inflated. Normal instruction costs, spawning costs, action rules and one-cycle instructions remain unchanged.

The initial editable colony is a minimal idle queen, not a solution:

~~~ant
.class queen
.size 16000
.memory 0
mov 1 -> r0
~~~

The player may add classes normally. No unlockable instructions, adaptive difficulty, artificial enemy energy grants or changes to combat physics.

### Solo objective (levels 1, 2, 3, 6)

Let G0 be the sum of initial ground energy and Gt the sum of remaining ground energy, including inaccessible stock. Score = (G0 - Gt) / G0. At the cap, pass if at least one player ant is active and 2*(G0 - Gt) >= G0. Fail immediately on total player inactivity. No automatic military victory against an absent opponent. Survival and net acquisition are both required. Depositing energy and repeatedly harvesting it cannot inflate the score. This is a proposed interpretation of the user's survival/resource objective.

### Duel objective (levels 4, 5, 7–13)

Use stage 20: military victory if only the player remains active after commitment; resource victory if both survive to the cap and the player's total held ant energy is greater. An opponent victory, equal-energy draw or simultaneous inactivity fails the attempt. Either type of player victory clears the level. The player may attack the passive opponent, but the opponent itself never attacks. Each level is one fixed match, not a multi-seed tournament.

## 2. Six teaching levels

| Level | Name | Map | Max cycles | Initial food energy | Pass | Skill |
|---:|---|---|---:|---:|---|---|
| 1 | First Harvest | Open 16×16 | 8,000 | 14,400 | Alive, deplete ≥ 7,200 | Movement, harvesting, basic survival |
| 2 | Broken Paths | Rock-partitioned 16×16 | 12,000 | 14,400 | Alive, deplete ≥ 7,200 | Touch tags, detours, obstacle avoidance |
| 3 | Shifting Sands | Sparse 64×64 desert, all sand | 24,000 | 11,400 | Alive, deplete ≥ 5,700 | Sparse search, energy efficiency, optional construction |
| 4 | Shared Cave | Rich Cave 24×24 | 16,000 | 156,364 | Defeat Grazer | Resource competition and reserves |
| 5 | Desert Rival | Desert 64×64, all sand | 32,000 | 20,327 | Defeat Grazer | Scarcity, sustained economy |
| 6 | Labyrinth | Thin-walled Maze 32×32, all sand | 32,000 | 25,200 | Alive, deplete ≥ 12,600 | Search, path memory, sand construction |

### Exact tutorial layouts

Coordinates are zero-based, x then y. The fixture archive includes all thirteen maps as row-major tile arrays; implementation need not reconstruct them from prose.

1. **First Harvest:** 16×16 open ground. Four 3×3 food patches starting at (2,2), (11,2), (2,11), (11,11); each food tile has 400 energy. Spawn (7,7). No obstacles. VM seed tutorial-1-v1.
2. **Broken Paths:** Same food patches and spawn, two single-tile rock partitions at x=6 and x=9. The left wall has a two-tile opening at y=13,14; the right at y=1,2. Exactly 28 rock tiles. Navigate around partitions; no construction required. Seed tutorial-2-v1.
3. **Shifting Sands:** 64×64, spawn (7,7). Five exposed 2×2 patches with 350 energy per tile, top-lefts (5,5), (13,6), (5,15), (20,11), (29,16). One 4×4 pocket starting at (15,17), 275 energy per tile, enclosed by a 20-tile single-depth sand ring. Exposed patches contain 7,000 energy, so the goal is achievable by exploration or by learning to open the pocket with build. Construction is useful, not artificially compulsory. Seed tutorial-3-v1.
4. **Shared Cave:** Existing Rich Cave generator, 24×24 and minimum queen path 8. Seed campaign-grazer-cave-v1, actual initial walkable path 22, starts (7,1) and (2,23). Player is team 0.
5. **Desert Rival:** Existing Desert generator, 64×64, 100% sand obstacles, bounded initial walkable path 12–20. Seed campaign-grazer-desert-v1, actual path 16, starts (33,21) and (20,35). Same opponent.
6. **Labyrinth:** 32×32 with seeded DFS maze and two-tile corridors separated by one-tile sand walls. Last cells are three tiles wide to fit the grid with a one-tile perimeter. Preserve current eight-neighbor diagonal movement including corner traversal. Terrain seed campaign-calibration-v1, VM seed tutorial-6-v2, spawn (23,8). Six distinct 12-tile food pockets, 350 energy per tile; centers have initial shortest-path distances 0, 8, 16, 24, 32, 44. The first two pockets provide only one third of the stock. Exact pocket cells are in the fixture. The original Perlin-food proposal was too hard: none of the seven reference policies achieved 50% by 32k; the chosen pocket layout is feasible.

### Grazer — the first non-attacking opponent

A single standard-size, blind queen. It checks energy and current tile food, harvests when food exists and its energy is below 15,900, otherwise chooses a random direction and moves. No attack, spawn, send, mark, deposit or build. All costs are normal. It can outlast inefficient foragers and win via held energy, including military victory if the player exhausts itself. Tested exact assembly is in the fixture. It is a tutorial opponent, not an eighth competitive engine.

## 3. Seven opponents, seven distinct final levels

Final arenas retain Rich Cave and Desert at 64×64. Only Maze shrinks to 32×32. Deserts and Mazes use all sand; caves retain normal mixed terrain. All final levels have a 32k cap and standard stage-20 victory rules. Use fixed starts: player always team 0, opponent team 1. Both starting sites are within four walkable steps of food, with similar accessible stock in their immediate neighborhoods. Initial shortest-path distance 12–20 for cave/desert and 8–14 for Maze avoids both the previous ~245-tile Maze separation and three-step queen rushes.

Points = win 1, draw 0.5. The paired score is the opponent's twelve-game calibration against the other six reference colonies in both positions on the specific level map. Fixed-seat score is the six games in which the opponent is team 1. The paired scores strictly increase and fixed-seat scores are nondecreasing.

| Level | Name | Opponent | Map, seed suffix | Initial path | Opponent points / 12 | Opponent team-1 points / 6 |
|---:|---|---|---|---:|---:|---:|
| 7 | Eyes in the Sand | Watchers | Desert v1 | 16 | 2.5 | 1 |
| 8 | Moving Mountains | Engineers | Rich Cave v3 | 16 | 3 | 2 |
| 9 | Labyrinth Vanguard | Predator Vanguard | Maze v3 | 13 | 5 | 3 |
| 10 | The Long Pursuit | Predator Longstride | Maze v4 | 8 | 7 | 4 |
| 11 | The Federation | Federation | Desert v4 | 16 | 9 | 4 |
| 12 | The Empire | Empire | Rich Cave v2 | 16 | 10 | 5 |
| 13 | Shock Lancers | Shock Lancers | Desert v3 | 20 | 11 | 5 |

Seed names are campaign-calibration-v1 through campaign-calibration-v4. Different terrain presets yield distinct maps; every selected arena/seed pair is distinct.

| Level | Initial ground energy | Player start | Opponent start | Local food, player / opponent (path radius 4) |
|---:|---:|---|---|---|
| 7 | 24,422 | (60,20) | (44,8) | 720 / 715 |
| 8 | 973,827 | (15,1) | (16,17) | 16,930 / 16,899 |
| 9 | 88,647 | (15,2) | (2,6) | 1,642 / 1,628 |
| 10 | 78,581 | (10,10) | (11,6) | 2,373 / 2,386 |
| 11 | 23,128 | (58,63) | (60,47) | 162 / 160 |
| 12 | 1,058,575 | (39,35) | (27,19) | 15,851 / 15,797 |
| 13 | 23,485 | (62,20) | (42,27) | 362 / 364 |

Shock Lancers is the final opponent on its strongest terrain. The two Maze duels force navigation and pursuit. Federation's scarcity management and Empire's rich-cave strength serve as stepping stones. This is a difficulty proxy, not a guarantee against every possible player program.

## 4. Calibration findings

Node v24.24.0; real stage-20 engine, unchanged policies. Tested every pair on four seeds on each of the three proposed map types with both seating orders: 21 × 2 × 4 × 3 = **504 games**. All completed with no VM faults and exact energy conservation. A preliminary mixed-rock Desert version was replaced by 100%-sand Desert and remeasured; selected results are all-sand.

| Opponent (weak to strong) | All-arena points / 144 | Mean final energy share |
|---|---:|---:|
| Watchers | 61.5 | 47.3% |
| Engineers | 65 | 44.4% |
| Predator Vanguard | 65 | 47.5% |
| Predator Longstride | 71 | 46.5% |
| Federation | 71 | 51.4% |
| Empire | 77.5 | 55.1% |
| Shock Lancers | 93 | 57.9% |

Equal global points are ordered by mean final energy share. The exact arena assignment was selected for rising paired and fixed-seat scores. Same seeds were used for calibration and map assignment, not independent validation against unknown player agents.

| Map | Games | Military | Resource | Draw |
|---|---:|---:|---:|---:|
| Rich Cave | 168 | 24 | 144 | 0 |
| Desert | 168 | 27 | 140 | 1 |
| Thin Maze | 168 | 54 | 114 | 0 |
| Total | 504 | 105 | 398 | 1 |

Thin Maze and closer starts together increased military victories to 54/168 (32.1%), versus 0/84 in the earlier standard Maze. This does not isolate the effects of wall thickness and start separation. Cave/desert dimensions did not shrink in the final seven levels.

### Tutorial validation

The current random-walker starter, scaled to a 16,000-energy queen, and seven unchanged reference colonies were evaluated on each selected solo layout. Grazer was also included in the solo probes. Success means surviving the full cap and depleting half of the initial stock.

| Level | Random-walker outcome | Reference colonies passing |
|---:|---|---:|
| 1 | Pass; 14,300/14,400 depleted, 6,300 energy remaining | 7/7 |
| 2 | Fail; reaches 50%, then exhausts itself by cycle 8,805 | 7/7 |
| 3 | Fail; 3,150/11,400 depleted, then extinct | 4/7 |
| 6 | Fail; 8,400/25,200 depleted, then extinct | 6/7 |

The original Perlin-food Maze defeated all seven reference policies under the 50% objective. Six programs can complete the revised dense-pocket version; the passing references first reached 50% around 6,700–15,800 cycles (100-cycle sampling granularity). Different tasks test different skills; reference pass rates are not monotone. Requiring survival at the cap is useful: the random walker finds enough food on stage 2, but cannot maintain energy. If immediate success upon reaching 50% is preferred, stage 2 should be recalibrated.

In both seat orders, all seven tuned colonies beat Grazer on the small cave and all-sand desert (14/14 on each). The starter lost both cave games by resource victory and both desert games by exhausting itself into inactivity. Grazer can therefore defeat a first random walker without attacking, but is vulnerable to competent colonies. The 68 selected tutorial and passive test rows (36 solo including Grazer controls, 32 passive-opponent) are included in the evidence; rejected probes are also preserved.

## 5. Human and AI play (proposed interfaces)

Campaign as the default game flow: current level number/name, concise task, cycle/cap, live map, existing source editor, debugger and statistics, active ant count, solo goal progress or both colony energy totals, terminal outcome, Retry/Next. On success unlock exactly the next level and keep source definitions locally. Failed compilation or simulation faults show diagnostics, not advancement. The player can revisit earlier completed levels without losing progress. Finishing the final match displays “Campaign complete — 13/13” and ends the campaign. Existing separate sandbox play can remain for practice, not another level.

A local terminal interface is essential for AI players rather than requiring a specific model service or browser clicks. Proposed commands (not yet implemented):

~~~sh
node tools/campaign.js list --json
node tools/campaign.js describe --level=3 --json
node tools/campaign.js run --level=3 --colony=path/to/colony.json --json
~~~

The run command uses the same evaluator as the UI, with structured outcome, error logs, cycles, energy, depletion, ant counts, fees and action counters; optional timeline. Read-only trials do not overwrite saved progress. For official completion, submit the current level with a valid source; unlock the next number only upon passing. Use local terminal progress and existing browser persistence, with shared definitions, validation and scoring. No external LLM service needed.

AI-agent instructions: read the instruction reference, inspect current task and logs, change only editable colony source, run the level, diagnose energy/obstacle/contact failures, iterate and carry the program forward. Do not modify the evaluator, the opponent's program, maps or costs. Fixed maps are inspectable and coordinate-based navigation is allowed; no hidden replay seeds or mandatory multi-game clears. This is a programming game rather than a contest security sandbox.

## 6. Proposed decisions and implementation plan

| ID | Decision | Status |
|---|---|---|
| D86 | Linear campaign: three introductory solo challenges, two matches against a simple forager, a solo Maze, then the seven tuned opponents once each. | User-requested concept |
| D87 | Solo goals: survive cap and net depletion ≥ 50%; exact caps, resource fields and tutorial layouts. | Proposed; confirm |
| D88 | Fixed match per level; source carried forward, world resets, queen starts at 16k; both victories accepted against enemies. Retry after failure; finish after thirteen clears. | Proposed contract |
| D89 | Freeze calibrated opponent/arena selection. Preserve 64×64 final cave/desert, 32×32 thin Maze, bounded walkable starts. | User-authorized design/calibration; precise selection proposed |
| D90 | Campaign default flow with editor/stats, deterministic local CLI for human and AI players, simple local progression, no external model calls. | Proposed interface |

After approval, implement one incremental stage on stage 20:
1. Define manifest/shared evaluator, fixed-world loader and true one-queen solo initialization. Keep versus termination, VM/ISA, costs, historical profiles and existing policies intact. Reuse measured layouts rather than untested approximations.
2. Implement UI and CLI using the same evaluator, source carryover, goal feedback, controlled retry/advance, finish screen and local progress.
3. Test deterministic geometry, exactly one start in solo/two in versus, half-depletion boundary, extinction, military/resource outcomes and ties, invalid source/queen, source carryover/world reset, all thirteen levels, fixed opponents, CLI/UI parity, historical archives and browser rendering. Reproduce measured fixture results.

Non-goals: retune the seven engines, change sizes/eyesight/memory, variable latency, extra levels, extra online accounts, leaderboards, model API integrations or new mechanics. User/AI playtesting remains pending, but is not an additional per-level completion requirement.

**Confirmation requested:** approve the 13-level structure and solo completion condition (survive to the cap AND consume at least half of initial ground stock), plus shared editor and CLI. I recommend this condition because it tests sustainable behavior, not one successful harvesting burst. The prototype maps and calibration were executed; production campaign implementation has not started.
