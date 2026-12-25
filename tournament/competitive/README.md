# Stage 18 — competitive colony retuning and navigation opcodes

## Executive findings

- All 84 tuned solo trajectories survived, compared with 19 of 84 stage-17 trajectories; average ending awake population increased from 1.02 to 50.80. Ending energy increased from 115,465 to 2,655,820.
- Against their exact predecessors, the seven new policies won **75 of 84**, drew nine, and lost zero.
- The new round robin had **240 draws in 252 games**, versus five before. Engineers led official points (38/72); Shock Lancers led mean final energy share (62.1%). A points ranking under this draw-heavy rule is weak evidence of absolute combat strength.
- Solo raw net consumption fell 31.4% overall, especially in Rich Cave; Desert and Maze consumption rose. Equal-weight depletion fraction was 50.58% → 47.27%. This is the main tradeoff: survival and sustained useful activity improved, not raw depletion everywhere.
- The same action-fee schedule and one instruction per ant per cycle remain. Successful moves and attack removals increased substantially in duels, even as fees fell.

## New instructions and implementation

All three have fee 0, execute in one cycle, and retain independent fee overrides.

| Syntax | Semantics |
|---|---|
| dirTo rX1, rY1, rX2, rY2 -> rDir | Existing direction index 0–8 via signs of coordinate differences; HERE=4 for identical points. No pathfinding, terrain query or implicit move. |
| vecSub rX1, rY1, rX2, rY2 -> rDX, rDY | First vector minus second, simultaneous outputs. |
| clamp rV, rMin, rMax -> rD | Inclusive interval; runtime fault if minimum exceeds maximum. |

Distinct outputs, snapshot read/alias behavior and atomic numerical fault semantics match prior vectors. No variable latency, cooldowns, new simulation rules or dependencies. All seven queens still start at 16,000 energy. Every existing role's body size, memory allocation and eyesight is retained. Complete stage-17 profile and source exports remain available for exact replay.

## Experimental design and sequential tuning

The real engine is used in every run; solo changes only no-opponent termination. Attempts are counted when observing an awake ant before evaluation. Actual engine counter changes attribute successful harvest, move, transfer, attack and reproduction activity to acting teams. Build attempts/successes are global. The benchmark enforces conservation, actual instruction-fee reconciliation, attempt counts and successful action counters, and fails on a VM fault.

| Phase | Games | Purpose |
| --- | --- | --- |
| Solo search | 126 | 7 colonies × 6 modes × 3 maps, one training seed, seat 0 |
| Versus search | 252 | 7 × 3 combat variants × 2 fixed opponents × 3 maps × 2 seats |
| Solo holdout before/after | 84 + 84 | 7 × 3 maps × 2 holdout seeds × 2 seats per generation |
| Round robin before/after | 252 + 252 | 21 pairs × 3 maps × 2 holdout seeds × 2 seats per generation |
| Cross-generation holdout | 84 | 7 matched identities × 3 maps × 2 holdout seeds × 2 seats |
| Total | 1134 | All complete, zero logged VM faults |

All use the stage-17 action-fee economy (new unused opcodes have fee zero), unchanged 64×64 presets, 24,000-cycle cap, and ordinary extinction/cycle-limit rules. Stage-17 programs are evaluated on the same engine. Solo search uses competitive-train-v1; versus search uses competitive-versus-train-v1. Independent holdout seeds are competitive-holdout-v1 and competitive-holdout-v2. Opponent placement is mirrored. Holdouts were not used for selection.

### Solo search

The six modes were baseline, frugal, balanced, reserve, harvester and surge. Per-run fitness: net ground depletion / initial ground energy + 0.25 × survival indicator + 0.20 × ending colony energy / (initial ground energy + 16,000). Average fitness gives equal weight to maps. This delegated objective values continued operation and live energy as well as resource depletion; it is not a game scoring change.

New candidates check the next tile before every exploration move; blocked headings return to the ordinary scan, avoiding paid wall bumps. They reject adjacent food below their selected threshold (16–26 energy) and skip harvesting tiny deposits (<6). Reproductive actors retain a modest movement reserve when no nearby food is available rather than spend their last energy blindly. They still rescan for food, enemies and opportunities to communicate or reproduce; low-energy guards can remain active, contributing to survival and draws. Harvester/surge choose the richest accessible adjacent food, and clamp limits movement budgets for guarded actors. The builder keeps earthworks and aid, avoiding a full-body or tiny-deposit harvest. Watchers use dirTo and vecSub for broadcast-driven routing. Brood gates are recalculated against actual assembled spawn prices.

| Colony | Selected solo mode | Training score | Baseline score | Versus mode | Versus points /12 |
| --- | --- | --- | --- | --- | --- |
| Predator Longstride | surge | 0.720 | 0.627 | pressure | 6.5 |
| Shock Lancers | surge | 0.698 | 0.582 | pressure | 6.5 |
| Predator Vanguard | surge | 0.702 | 0.439 | pressure | 6 |
| Federation | balanced | 0.858 | 0.616 | pressure | 6 |
| Empire | harvester | 0.862 | 0.540 | pressure | 6 |
| Engineers | surge | 0.909 | 0.625 | pressure | 6.5 |
| Watchers | harvester | 0.739 | 0.559 | pressure | 6 |

### Versus search

Starting from solo winners, three combat variants were evaluated against fixed solo-trained opponents at offsets +1 and +3 in roster order. Each candidate sees all maps and both seats. Solo retains the solo combat code; pressure attacks detected neighbors immediately and rechecks the tag before repeating; burst retains the old capacity-opening ground deposit but repeats contact attacks instead of entering the full scan. Select by official points (win 1, draw 0.5, loss 0), then mean final energy share, then gross harvest. Every colony selected pressure; avoid pre-attack dumping of energy and repeated scans. Attacks can still target stale tile observations under the unchanged simultaneous-action rules. Builders retain their distinct defensive construction behavior.

## Solo holdout: resource acquisition and endurance

Totals over 84 runs per generation. Awake means positive energy. Net depletion equals initial minus final ground energy, including redeposits; gross harvest counts repeated recovery. An energy unit spent on actions contributes to net depletion but does not strengthen a colony.

| Metric | Stage 17 | Stage 18 | Change |
| --- | --- | --- | --- |
| Surviving colonies | 19/84 | 84/84 | +65 |
| Net ground energy consumed | 25,307,878 | 17,349,188 | -31.4% |
| Mean per-run ground depletion | 50.58% | 47.27% | -3.31 pp |
| Final energy | 115,465 | 2,655,820 | +2200.1% |
| Average ending awake ants | 1.02 | 50.80 | — |
| Successful moves | 1,187,953 | 1,286,438 | +8.3% |
| Move attempts | 2,447,254 | 1,291,597 | -47.2% |
| Movement success | 48.54% | 99.60% | — |
| Unique tiles visited (sum per run) | 139,170 | 137,732 | -1.0% |
| Gross harvest | 25,318,078 | 17,441,348 | -31.1% |
| Actual instruction fees | 25,378,105 | 14,389,523 | -43.3% |
| Extra spawn overhead | 1,158,308 | 1,647,845 | +42.3% |
| Births | 4,416 | 4,721 | +6.9% |

### Map-specific results
| Map | Old net | New net | Change | Old survived /28 | New survived /28 | Old mean depletion | New mean depletion |
| --- | --- | --- | --- | --- | --- | --- | --- |
| rich-cave | 23,804,750 | 15,491,622 | -34.9% | 16 | 28 | 79.47% | 51.63% |
| desert | 430,308 | 538,346 | +25.1% | 0 | 28 | 58.12% | 72.77% |
| maze | 1,072,820 | 1,319,220 | +23.0% | 3 | 28 | 14.15% | 17.40% |

### By colony (12 solo trajectories each)
| Colony | Old net | New net | Old→new survival | Old→new final energy | Mean awake at end (new) | New mean depletion |
| --- | --- | --- | --- | --- | --- | --- |
| Predator Longstride | 3,054,403 | 2,009,490 | 3→12 | 11,505→315,766 | 36.2 | 43.30% |
| Shock Lancers | 3,645,648 | 1,789,145 | 4→12 | 50,273→636,101 | 26.7 | 41.95% |
| Predator Vanguard | 3,351,745 | 1,971,346 | 1→12 | 520→277,434 | 46.3 | 41.64% |
| Federation | 3,320,957 | 3,459,133 | 0→12 | 0→228,924 | 94.4 | 57.59% |
| Empire | 4,294,602 | 3,383,755 | 1→12 | 245→620,858 | 45.9 | 59.01% |
| Engineers | 3,810,066 | 3,103,022 | 6→12 | 14,114→276,255 | 87.8 | 49.58% |
| Watchers | 3,830,457 | 1,633,297 | 4→12 | 38,808→300,482 | 18.2 | 37.82% |

Rich Cave has far more ground energy than the other presets and dominates raw aggregate depletion. Baseline ants burned most of that harvest and exhausted reserves. Retuned policies preserve more energy and survive while harvesting less in Rich Cave. They improve absolute net collection in Desert and Maze. The raw net loss is real; this is not an unqualified improvement in acquisition.

## Competitive rankings: independent full round robins

Each colony plays 72 games (six opponents × three maps × two seeds × two mirrored seats), 252 distinct games per generation. W/D/L and points are official outcomes. Sort points first, then mean per-game final energy share (0.5 if both have zero), then ID; the latter two are reporting tie-breaks only. Points range 0–72.

| New rank | Colony | New W/D/L | New points | New energy share | Old rank | Old W/D/L | Old points | Old energy share |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Engineers | 4/68/0 | 38 | 46.79% | 3 | 46/0/26 | 46 | 63.89% |
| 2 | Shock Lancers | 2/69/1 | 36.5 | 62.09% | 1 | 51/3/18 | 52.5 | 72.77% |
| 3 | Predator Longstride | 1/71/0 | 36.5 | 50.97% | 5 | 29/2/41 | 30 | 41.78% |
| 4 | Predator Vanguard | 2/69/1 | 36.5 | 42.51% | 7 | 14/2/56 | 15 | 20.72% |
| 5 | Empire | 2/68/2 | 36 | 57.02% | 2 | 46/0/26 | 46 | 63.89% |
| 6 | Federation | 1/70/1 | 36 | 51.12% | 6 | 25/0/47 | 25 | 34.72% |
| 7 | Watchers | 0/65/7 | 32.5 | 39.50% | 4 | 36/3/33 | 37.5 | 52.23% |

**Interpretation:** Engineers lead on unchanged win criteria and never lost a holdout game. Shock Lancers have the highest energy share; Empire is next by that measure. The new round robin is draw-dominated (240/252), making the differences in official points small. The stage-17 round robin had 247 decisive matches. Resource exhaustion rather than direct competition can determine an official winner.

### Pairwise results (new policies, row versus column; W/D/L)
| Colony | PL | SL | PV | Fed | Emp | Eng | Wat |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PL | — | 0/12/0 | 0/12/0 | 0/12/0 | 0/12/0 | 0/12/0 | 1/11/0 |
| SL | 0/12/0 | — | 0/12/0 | 0/12/0 | 1/10/1 | 0/12/0 | 1/11/0 |
| PV | 0/12/0 | 0/12/0 | — | 0/11/1 | 1/11/0 | 0/12/0 | 1/11/0 |
| Fed | 0/12/0 | 0/12/0 | 1/11/0 | — | 0/12/0 | 0/11/1 | 0/12/0 |
| Emp | 0/12/0 | 1/10/1 | 0/11/1 | 0/12/0 | — | 0/12/0 | 1/11/0 |
| Eng | 0/12/0 | 0/12/0 | 0/12/0 | 1/11/0 | 0/12/0 | — | 3/9/0 |
| Wat | 0/11/1 | 0/11/1 | 0/11/1 | 0/12/0 | 0/11/1 | 0/9/3 | — |

PL = Predator Longstride, SL = Shock Lancers, PV = Predator Vanguard, Fed = Federation, Emp = Empire, Eng = Engineers, Wat = Watchers. Every off-diagonal cell has 12 games.

### Direct comparison against the previous version of each colony
| Colony | Tuned W/D/L | Tuned final energy | Old final energy |
| --- | --- | --- | --- |
| Predator Longstride | 10/2/0 | 234,744 | 12,453 |
| Shock Lancers | 10/2/0 | 494,947 | 17,635 |
| Predator Vanguard | 12/0/0 | 239,650 | 0 |
| Federation | 12/0/0 | 191,393 | 0 |
| Empire | 12/0/0 | 310,748 | 0 |
| Engineers | 9/3/0 | 196,223 | 3,875 |
| Watchers | 10/2/0 | 248,525 | 10,652 |
| Total | 75/9/0 | 1,916,230 | 44,615 |

This confirms the tuned policies beat the previous ones under actual match rules, not merely a constructed energy ranking. It does not prove every victory was through direct attack; predecessor self-exhaustion remains a possible loss mechanism.

## Duel energy and action statistics
| Metric | Stage 17 | Stage 18 | Change |
| --- | --- | --- | --- |
| Decisive games | 247 | 12 | -95.1% |
| Draws | 5 | 240 | +4700.0% |
| Net ground depletion | 79,786,947 | 78,553,117 | -1.5% |
| Final energy (both teams) | 1,753,674 | 8,315,002 | +374.1% |
| Average final awake population per game (both teams) | 5.83 | 47.83 | — |
| Gross harvested | 87,770,284 | 78,880,317 | -10.1% |
| Gross stolen | 7,238,740 | 200,598,393 | +2671.2% |
| Attack removals (kills) | 9,605 | 15,028 | +56.5% |
| Attack attempts | 24,005 | 531,391 | +2113.7% |
| Successful moves | 3,651,669 | 5,426,697 | +48.6% |
| Move attempts | 7,681,702 | 5,448,234 | -29.1% |
| Movement success | 47.54% | 99.60% | — |
| Movement fee per successful step | 21.03 | 10.04 | — |
| Actual opcode fees | 80,586,928 | 68,171,476 | -15.4% |
| Extra spawn overhead | 5,510,345 | 10,130,639 | +83.8% |
| Successful spawns | 22,174 | 29,026 | +30.9% |
| Successful builds | 170 | 146 | -14.1% |

Gross stolen energy is not new acquisition: an energy unit can pass back and forth many times. More attack attempts reflect persistent contact and more living ants. Attack removals are production-engine counts; stale tile observations can allow a friendly target, so these are not confirmed enemy-only kills. Building remains active. Extra spawn overhead rose because more ants spawned and code became longer; coefficients did not change.

| Map | Old decisive /84 | New decisive /84 | Old net | New net | Old kills | New kills |
| --- | --- | --- | --- | --- | --- | --- |
| rich-cave | 79 | 2 | 72,711,319 | 68,567,934 | 9,198 | 14,477 |
| desert | 84 | 10 | 1,650,865 | 1,943,391 | 406 | 535 |
| maze | 84 | 0 | 5,424,763 | 8,041,792 | 1 | 16 |

### New duel totals by colony (72 games each)
| Colony | Gross harvest | Gross stolen | Kills | Move success | Actual fees | Spawn overhead | Ending energy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Engineers | 12,778,629 | 25,044,363 | 1,495 | 99.55% | 10,460,238 | 2,191,895 | 631,853 |
| Shock Lancers | 8,490,675 | 35,724,375 | 3,238 | 99.84% | 7,336,511 | 402,480 | 2,398,823 |
| Predator Longstride | 8,873,316 | 28,786,753 | 2,286 | 99.76% | 8,380,928 | 681,120 | 1,035,334 |
| Predator Vanguard | 7,730,761 | 22,383,946 | 1,736 | 99.73% | 7,387,383 | 817,344 | 586,841 |
| Empire | 15,834,402 | 41,300,672 | 2,826 | 99.28% | 13,158,853 | 1,797,477 | 1,934,930 |
| Federation | 16,690,028 | 21,597,765 | 1,114 | 99.62% | 14,198,190 | 2,528,518 | 695,431 |
| Watchers | 8,482,506 | 25,760,519 | 2,333 | 99.68% | 7,249,373 | 1,711,805 | 1,031,790 |

### Visual communication
| Counter | Stage 17 | Stage 18 |
| --- | --- | --- |
| movesSeen | 225,275 | 524,425 |
| broadcasts | 13,025 | 88,970 |
| messagesReceived | 3,081 | 74,666 |
| messageReads | 2,725 | 73,365 |
| senseReads | 14,072 | 26,633 |
| senseDropped | 121,910 | 381,424 |
| inboxDropped | 0 | 2,048 |

Raw totals increase partly because colonies live longer. Eye costs and receiver-range communication are unchanged.

## Instruction usage
- Before: 52,036,946 attempted instructions across duel ant-cycles; 84.10% zero-base-fee attempts; actual fees / attempted instruction = 1.549 energy.
- After: 306,450,533 attempted instructions across duel ant-cycles; 97.62% zero-base-fee attempts; actual fees / attempted instruction = 0.222 energy.

The increase in free computation is partly a consequence of survival. This is not variable latency. Native direction and vector subtraction execute in Watchers; clamp executes in adaptive movement budgets. The five earlier vectors remain available but these policies do not require them for local grid decisions.

| Opcode | Duel attempts old | Duel attempts new | New attempt share | Duel energy old | Duel energy new | Solo attempts new |
| --- | --- | --- | --- | --- | --- | --- |
| goto | 18,486,804 | 132,349,584 | 43.19% | 0 | 0 | 32,278,493 |
| mov | 3,908,232 | 50,088,051 | 16.34% | 0 | 0 | 12,464,898 |
| set-e | 7,437,487 | 34,049,532 | 11.11% | 0 | 0 | 8,375,102 |
| set-ge | 971,297 | 20,866,399 | 6.81% | 0 | 0 | 5,086,492 |
| energy | 1,583,003 | 14,163,011 | 4.62% | 0 | 0 | 3,552,997 |
| set-le | 0 | 10,942,668 | 3.57% | 0 | 0 | 2,746,759 |
| set-g | 1,707,790 | 10,167,488 | 3.32% | 0 | 0 | 2,491,649 |
| sub | 1,858,193 | 6,911,420 | 2.26% | 0 | 0 | 1,678,623 |
| add | 1,108,611 | 5,472,259 | 1.79% | 0 | 0 | 1,434,807 |
| move | 7,681,702 | 5,448,234 | 1.78% | 76,779,895 | 54,474,360 | 1,291,597 |
| rand | 966,179 | 3,741,730 | 1.22% | 0 | 0 | 943,960 |
| set-ne | 258,649 | 2,360,645 | 0.77% | 0 | 0 | 581,289 |
| div | 400 | 1,346,832 | 0.44% | 0 | 0 | 353,949 |
| floor | 400 | 1,346,790 | 0.44% | 0 | 0 | 353,935 |
| clamp | 0 | 1,345,310 | 0.44% | 0 | 0 | 353,786 |
| store | 73,954 | 1,069,806 | 0.35% | 0 | 0 | 307,211 |
| load | 112,918 | 803,633 | 0.26% | 0 | 0 | 216,689 |
| mul | 1,733,169 | 630,181 | 0.21% | 0 | 0 | 175,386 |
| position | 3,467,842 | 625,867 | 0.20% | 0 | 0 | 174,714 |
| mod | 59,952 | 622,897 | 0.20% | 0 | 0 | 174,185 |
| harvest | 387,826 | 577,629 | 0.19% | 1,938,917 | 2,888,114 | 147,559 |
| attack | 24,005 | 531,391 | 0.17% | 359,012 | 7,944,172 | 0 |
| recv | 43,346 | 278,750 | 0.09% | 43,346 | 278,750 | 57,538 |
| set-l | 28,931 | 238,334 | 0.08% | 0 | 0 | 49,519 |
| read | 21,937 | 181,904 | 0.06% | 21,937 | 181,904 | 34,348 |
| send | 13,025 | 88,970 | 0.03% | 13,025 | 88,970 | 20,615 |
| deposit | 20,858 | 72,343 | 0.02% | 104,286 | 361,715 | 19,033 |
| mark | 40,827 | 53,670 | 0.02% | 163,301 | 214,680 | 14,584 |
| sense | 16,609 | 38,281 | 0.01% | 16,609 | 38,281 | 7,578 |
| spawn | 22,830 | 33,923 | 0.01% | 1,141,500 | 1,696,150 | 9,245 |
| dirto | 0 | 1,429 | 0.00% | 0 | 0 | 133 |
| vecsub | 0 | 1,426 | 0.00% | 0 | 0 | 133 |
| build | 170 | 146 | 0.00% | 5,100 | 4,380 | 52 |
| abs | 0 | 0 | 0.00% | 0 | 0 | 0 |
| atan2 | 0 | 0 | 0.00% | 0 | 0 | 0 |
| ceil | 0 | 0 | 0.00% | 0 | 0 | 0 |
| colinear | 0 | 0 | 0.00% | 0 | 0 | 0 |
| cos | 0 | 0 | 0.00% | 0 | 0 | 0 |
| dist | 0 | 0 | 0.00% | 0 | 0 | 0 |
| inner | 0 | 0 | 0.00% | 0 | 0 | 0 |
| scale | 0 | 0 | 0.00% | 0 | 0 | 0 |
| sin | 0 | 0 | 0.00% | 0 | 0 | 0 |
| sqrt | 0 | 0 | 0.00% | 0 | 0 | 0 |
| vecsum | 0 | 0 | 0.00% | 0 | 0 | 0 |

Actual fees include partial charges for unaffordable instructions and mark duration surcharge, not body energy transfers or extra spawn overhead. The archive contains per-team fees/usage, gross successful actions, energy integrals, visited tiles, peak awake populations and visual counters.

## Reproduction and limitations

From the patched project root (Node.js, no dependencies), regenerate the candidate comparisons, freeze source and reproduce the holdout results. The checked-in selection already reproduces the embedded assembly; the regeneration does not train on the holdout.

~~~sh
node tools/competitive-benchmark.js --phase=solo --modes=baseline,frugal,balanced,reserve --seats=0 --seed=competitive-train-v1 --out=/tmp/competitive-solo.json
node tools/competitive-benchmark.js --phase=solo --modes=harvester,surge --seats=0 --seed=competitive-train-v1 --out=/tmp/competitive-solo2.json
node tools/competitive-select.js
node tools/embed-competitive.js --regenerate
for i in 1 2; do
  seed=competitive-holdout-v$i
  suffix=""
  if [ "$i" = 2 ]; then suffix=2; fi
  node tools/competitive-benchmark.js --phase=baseline --seed=$seed --out=/tmp/competitive-baseline-holdout$suffix.json
  node tools/competitive-benchmark.js --phase=final --seed=$seed --out=/tmp/competitive-final-holdout$suffix.json
  node tools/competitive-benchmark.js --phase=solo --modes=baseline --seed=$seed --out=/tmp/competitive-solo-baseline-holdout$suffix.json
  node tools/competitive-benchmark.js --phase=solo-final --seed=$seed --out=/tmp/competitive-solo-final-holdout$suffix.json
  node tools/competitive-benchmark.js --phase=cross --seed=$seed --out=/tmp/competitive-cross-holdout$suffix.json
done
node tools/competitive-archive.js
node tools/competitive-report.js
npm test
~~~

The auto-selection is a finite search with two fixed training opponents per candidate, not a tournament-wide optimum. Solo selection uses one training seed, so some parameters may overfit. Two independent holdout seeds provide stronger evidence but not a certificate on all generated worlds. No match result is relabeled as a win because of energy share. The high draw rate is a genuine consequence of maintaining active ants and unchanged win rules. Further tuning should investigate Rich Cave depletion without deliberately wasting energy, improve contact pursuit, and address Watchers' weak official points while retaining useful visual coordination.
