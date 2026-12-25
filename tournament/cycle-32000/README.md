# Stage 19 — 32,000-cycle round robin

The modern default match limit is increased from 24,000 to 32,000 cycles. All seven stage-18 colony programs, costs, map presets, simultaneous action rules, and win conditions are unchanged. The complete stage-18 profile retains 24,000 cycles.

**Results:** 252 real-engine games (84 per map): each of 21 unordered colony pairs plays on two stage-18 holdout seeds, competitive-holdout-v1 and competitive-holdout-v2, with both starting positions. These are the same maps and pairings as the earlier 24,000-cycle round robin. Each colony plays 24 games per map and 72 overall. All games use the new maximum and terminate early only under the existing rules. Every earlier decisive match reproduced exactly. All new matches had zero VM faults and reconciled actual instruction fees and energy conservation.

There were **15 decisive matches and 237 draws**, versus 12 decisive matches and 240 draws at 24,000. All three newly decisive games were in Rich Cave. Maze had no winner in any of 84 games. Extra time has only a modest effect on decisiveness.

## Per-map rankings

Official points: 1 for a win, 0.5 for a draw, 0 for a loss. Mean final energy share breaks equal-points ties for reporting only; it does not turn draws into wins. Rankings are descriptive of these two common seeds, not a population-wide proof of performance.

### Rich Cave
84 games; 5 decisive, 79 draws. 3 newly decisive relative to 24,000 cycles.

| Rank | Colony | W/D/L | Points | Mean energy share | Previous rank | Previous points |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Empire | 2/22/0 | 13 | 74.12% | 1 | 12.5 |
| 2 | Federation | 1/23/0 | 12.5 | 52.90% | 2 | 12.5 |
| 3 | Shock Lancers | 1/22/1 | 12 | 73.48% | 6 | 11.5 |
| 4 | Engineers | 0/24/0 | 12 | 31.56% | 5 | 12 |
| 5 | Watchers | 1/21/2 | 11.5 | 50.94% | 3 | 12 |
| 6 | Predator Longstride | 0/23/1 | 11.5 | 41.14% | 4 | 12 |
| 7 | Predator Vanguard | 0/23/1 | 11.5 | 25.85% | 7 | 11.5 |

### Desert
84 games; 10 decisive, 74 draws. 0 newly decisive relative to 24,000 cycles.

| Rank | Colony | W/D/L | Points | Mean energy share | Previous rank | Previous points |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Engineers | 4/20/0 | 14 | 52.36% | 1 | 14 |
| 2 | Shock Lancers | 2/22/0 | 13 | 63.44% | 2 | 13 |
| 3 | Predator Vanguard | 2/22/0 | 13 | 56.17% | 3 | 13 |
| 4 | Predator Longstride | 1/23/0 | 12.5 | 55.08% | 4 | 12.5 |
| 5 | Federation | 0/23/1 | 11.5 | 53.85% | 5 | 11.5 |
| 6 | Empire | 1/21/2 | 11.5 | 44.39% | 6 | 11.5 |
| 7 | Watchers | 0/17/7 | 8.5 | 24.71% | 7 | 8.5 |

### Maze
84 games; 0 decisive, 84 draws. 0 newly decisive relative to 24,000 cycles.

| Rank | Colony | W/D/L | Points | Mean energy share | Previous rank | Previous points |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Engineers | 0/24/0 | 12 | 55.51% | 4 | 12 |
| 2 | Shock Lancers | 0/24/0 | 12 | 54.71% | 1 | 12 |
| 3 | Predator Longstride | 0/24/0 | 12 | 54.46% | 3 | 12 |
| 4 | Predator Vanguard | 0/24/0 | 12 | 51.19% | 5 | 12 |
| 5 | Empire | 0/24/0 | 12 | 49.08% | 2 | 12 |
| 6 | Federation | 0/24/0 | 12 | 48.14% | 6 | 12 |
| 7 | Watchers | 0/24/0 | 12 | 36.92% | 7 | 12 |

All colonies have 12 official points; the printed order is solely the energy-share tie-break. There is no official Maze winner.

### Overall
252 games; 15 decisive, 237 draws. 3 newly decisive relative to 24,000 cycles.

| Rank | Colony | W/D/L | Points | Mean energy share | Previous rank | Previous points |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Engineers | 4/68/0 | 38 | 46.48% | 1 | 38 |
| 2 | Shock Lancers | 3/68/1 | 37 | 63.88% | 2 | 36.5 |
| 3 | Empire | 3/67/2 | 36.5 | 55.86% | 5 | 36 |
| 4 | Predator Vanguard | 2/69/1 | 36.5 | 44.40% | 4 | 36.5 |
| 5 | Federation | 1/70/1 | 36 | 51.63% | 6 | 36 |
| 6 | Predator Longstride | 1/70/1 | 36 | 50.23% | 3 | 36.5 |
| 7 | Watchers | 1/62/9 | 32 | 37.52% | 7 | 32.5 |

## Newly decisive games
| Map | Seed | Colony A | Colony B | Winner | End cycle |
| --- | --- | --- | --- | --- | --- |
| rich-cave | competitive-holdout-v1 | Watchers | Predator Longstride | Watchers | 31,264 |
| rich-cave | competitive-holdout-v1 | Watchers | Empire | Empire | 30,904 |
| rich-cave | competitive-holdout-v2 | Watchers | Shock Lancers | Shock Lancers | 27,235 |

## Effect of the longer cap
| Metric | 24,000 cap | 32,000 cap | Change |
| --- | --- | --- | --- |
| Decisive games | 12 | 15 | +3 |
| Draws | 240 | 237 | -3 |
| Successive run cycles (sum) | 5,970,303 | 7,883,706 | +32.0% |
| Net ground depletion | 78,553,117 | 87,693,293 | +11.6% |
| Total ending colony energy | 8,315,002 | 5,944,996 | -28.5% |
| Ending active ants (sum) | 12,054 | 10,594 | -12.1% |
| Gross harvested | 78,880,317 | 88,058,533 | +11.6% |
| Gross stolen | 200,598,393 | 226,973,782 | +13.1% |
| Successful moves | 5,426,697 | 6,340,724 | +16.8% |
| Attack removals | 15,028 | 17,721 | +17.9% |
| Actual instruction fees | 68,171,476 | 78,913,422 | +15.8% |
| Extra spawn overhead | 10,130,639 | 10,898,875 | +7.6% |
| Successful builds | 146 | 147 | +0.7% |

| Map | 24k net ground depletion | 32k net ground depletion | Change | 24k decisive | 32k decisive |
| --- | --- | --- | --- | --- | --- |
| rich-cave | 68,567,934 | 76,580,389 | +11.7% | 2 | 5 |
| desert | 1,943,391 | 1,961,913 | +1.0% | 10 | 10 |
| maze | 8,041,792 | 9,150,991 | +13.8% | 0 | 0 |

Net ground depletion includes energy ultimately spent on actions. Gross stolen energy may be transferred back and forth repeatedly. Attack removals are global engine counts, not verified enemy-only kills. More cycles allow additional depletion and combat, but the unchanged active-ant victory rule means many colonies with surviving reserves still draw.

## Reproduce
From the patched project root (Node.js; no new dependencies):

~~~sh
node tools/cycle-tournament.js --jobs=8
npm test
~~~

The runner uses the new default cap, fixed seed pair, and both seats. Output is saved to tournament/cycle-32000/ as manifest.json, runs.jsonl and summary.json. The summary computes overall and per-map results against the previously archived stage-18 matches. The raw rows include usage, actual fees, action counters, final energy and visual statistics for each match. No policy tuning was performed. The two matched seeds improve comparability but do not establish universal rankings. An actual browser rendering check is separate from automated DOM tests.
