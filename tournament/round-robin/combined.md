# Ant Game — round-robin tournament

## Executive summary

**Shock Lancers wins the standard tournament (6,000 cycles); Federation wins the 24,000-cycle diagnostic.** The latter beats Empire by only 4 points. Federation and Empire’s direct series ends 6–4–6; neither is established as universally stronger.

| Horizon | Games | Decisive | Draws | First | Second | Third |
| --- | --- | --- | --- | --- | --- | --- |
| 6,000-cycle standard | 160 | 1 | 159 | Shock Lancers (66 pts) | Empire (64 pts) | Federation (64 pts) |
| 24,000-cycle diagnostic | 160 | 135 | 25 | Federation (148 pts) | Empire (144 pts) | Longstride (79 pts) |

## Protocol

The entrants are the five currently playable built-ins: Longstride, Shock Lancers, Vanguard, Federation and Empire. No historical mutation contestants, ablations or self-matches are included. All exact sources are frozen inside matches.json. The previous engine, VM, world, costs and colony sources were left unchanged. Every game used the current profile: 64×64 map, memory coefficient 0.03, code coefficient 0.005, the existing 256-ant population cap and one instruction per ant per cycle. A side wins when the other side has no active ants; all-inactive or reaching the cycle cap draws.

There are ten unordered pairings, 8 fresh common map seeds (ant-round-robin-v1|map-0 through map-7), and two mirrored seats per map. Thus 160 unique trajectories were simulated to the 24,000-cycle cap or an earlier finish, yielding 160 standard and 160 extended outcomes. The exact state at or before 6,000 cycles is used as the standard result. Only cap termination changes across horizons; the first 6,000 cycles are identical. Independent standard replays for all ten pairings and an extended replay are tested. This is a controlled duration comparison, not 320 independent simulations. The standard cap remains unchanged in the game.

Scoring: W=3, D=1, L=0, with wins and actual energy/population tie-breaks as recorded in both reports.

## Does the game need a longer match limit?

At 6,000 cycles, 1/160 games are decisive. At 24,000 cycles, 135/160 (84.4%) are decisive. The sole early victory is Shock Lancers over Vanguard at cycle 5,147 (map-3, winner in seat 2); all remaining standard games draw. Empire has the best mean final energy differential at 6,000 cycles, +28,045.95, but that does not win a match. The long-horizon data strongly suggests that 6,000 cycles is too short to distinguish these particular policies by knockout wins. This does not change the default, and it does not establish 24,000 as a universal optimum.

Of the 134 games that reached 6,000 cycles as a draw and eventually became decisive, 114 (85.1%) were won by the 6,000-cycle energy leader; 20 were won by the trailing colony. Energy is a useful but imperfect early indicator.

### Largest comebacks after the 6,000-cycle checkpoint

| Map | First seat | Second seat | Early leader | 6k lead | Winner | Victory cycle |
| --- | --- | --- | --- | --- | --- | --- |
| map-6 | Longstride | Shock Lancers | Shock Lancers | 27,487 | Longstride | 21,706 |
| map-0 | Shock Lancers | Longstride | Shock Lancers | 16,616 | Longstride | 21,664 |
| map-0 | Longstride | Shock Lancers | Shock Lancers | 12,888 | Longstride | 15,384 |
| map-1 | Vanguard | Shock Lancers | Shock Lancers | 12,343 | Vanguard | 20,468 |
| map-3 | Federation | Empire | Empire | 11,980 | Federation | 19,617 |

## Robustness of the Federation–Empire ranking

Federation led the extended table by 4 points. Empire's mean final energy advantage was +16,101.72 versus Federation's +15,790.95. Federation recorded 39 wins and 0 losses against the older opponents; Empire recorded 37 wins and 0 losses against them. Federation went 16–0–0 against Vanguard; Empire went 15–1–0 against Vanguard. Longstride went 10–1–5 against Lancers.

Removing one common map (both seats of all pairings) yields this sensitivity check. It is descriptive, not a confidence interval or a significance test.

| Omitted map | First | Points | Second | Points |
| --- | --- | --- | --- | --- |
| map-0 | Federation | 129 | Empire | 126 |
| map-1 | Federation | 129 | Empire | 125 |
| map-2 | Empire | 133 | Federation | 130 |
| map-3 | Federation | 129 | Empire | 127 |
| map-4 | Federation | 129 | Empire | 123 |
| map-5 | Empire | 127 | Federation | 126 |
| map-6 | Federation | 129 | Empire | 123 |
| map-7 | Federation | 135 | Empire | 124 |

Federation remains first in 6/8 leave-one-map-out standings; Empire leads 2. Their ranking should not be overinterpreted. The 8 maps are the main shared independent environments; mirrored seats are paired, and the two cycle limits share the same trajectories. No parameter tuning was performed on this panel.

## Reproduction and files

```sh
node tools/round-robin.js 8 8
node tools/round-robin-report.js
npm test
```

The second argument to round-robin.js controls parallel workers, not randomness. All outputs under tournament/round-robin: standard.md and extended.md, matches.json (programs, configs, exact logs), games.csv (one row per recorded horizon and pairing/map/seat), standings.csv, pairings.csv, class-metrics.csv. All 61 automated tests passed, including independent production-engine replays of the standard prefixes and one extended game. The game interface and default configuration were not changed.

---

## 6,000-cycle standard report

**160 games** · 1 decisive (0.6%) · 159 draws. Each colony plays 64 games, 16 against each opponent.

### Standings

| Rank | Colony | W | D | L | Points | Win rate | Mean final energy Δ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Shock Lancers | 1 | 63 | 0 | 66 | 1.6% | -11,963.13 |
| 2 | Empire | 0 | 64 | 0 | 64 | 0.0% | +28,045.95 |
| 3 | Federation | 0 | 64 | 0 | 64 | 0.0% | +27,955.13 |
| 4 | Longstride | 0 | 64 | 0 | 64 | 0.0% | -19,950.23 |
| 5 | Vanguard | 0 | 63 | 1 | 63 | 0.0% | -24,087.72 |

Ranking uses 3 points for a win and 1 for a draw; in ties, wins, summed final energy differential, time-averaged energy differential, active-ant differential, living-ant differential, and stable ID. Energy is a diagnostic/tournament tie-break, not a match win condition.

### Head-to-head results

Each cell is the row colony’s wins–draws–losses in 16 games against the column colony.

| Row vs column | Longstride | Shock Lancers | Vanguard | Federation | Empire |
| --- | --- | --- | --- | --- | --- |
| Longstride | — | 0–16–0 | 0–16–0 | 0–16–0 | 0–16–0 |
| Shock Lancers | 0–16–0 | — | 1–15–0 | 0–16–0 | 0–16–0 |
| Vanguard | 0–16–0 | 0–15–1 | — | 0–16–0 | 0–16–0 |
| Federation | 0–16–0 | 0–16–0 | 0–16–0 | — | 0–16–0 |
| Empire | 0–16–0 | 0–16–0 | 0–16–0 | 0–16–0 | — |

### Head-to-head energy differential

Each cell is the mean final stored energy of the row colony minus the opponent, in energy units. Values are descriptive; rounds ending early contribute their actual terminal energy.

| Row vs column | Longstride | Shock Lancers | Vanguard | Federation | Empire |
| --- | --- | --- | --- | --- | --- |
| Longstride | — | -3,915.8 | +3,041.6 | -35,744.7 | -43,182.0 |
| Shock Lancers | +3,915.8 | — | +14,938.5 | -32,550.3 | -34,156.5 |
| Vanguard | -3,041.6 | -14,938.5 | — | -42,257.0 | -36,113.8 |
| Federation | +35,744.7 | +32,550.3 | +42,257.0 | — | +1,268.5 |
| Empire | +43,182.0 | +34,156.5 | +36,113.8 | -1,268.5 | — |

### Economy and combat

| Colony | Mean final energy | Mean in-game energy Δ | Mean active ants at end | Mean peak active | Births | Enemy ants killed | Energy harvested | Enemy energy stolen | Energy deposited |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shock Lancers | 20,641.4 | -7,931.6 | 9.42 | 11.28 | 731 | 434 | 5,300,339 | 851,800 | 873,145 |
| Empire | 51,074.0 | +12,467.7 | 45.61 | 49.81 | 3,710 | 485 | 17,881,852 | 947,852 | 1,144,773 |
| Federation | 48,664.7 | +17,694.5 | 47.05 | 52.97 | 3,922 | 598 | 19,283,862 | 1,191,617 | 1,615,913 |
| Longstride | 15,035.0 | -8,635.7 | 13.55 | 24.75 | 2,078 | 315 | 8,646,435 | 821,245 | 822,147 |
| Vanguard | 9,704.8 | -13,595.0 | 10.80 | 24.80 | 1,924 | 213 | 8,067,176 | 648,009 | 741,116 |

Births exclude the initial queen. Counts are totals across each colony’s games. Deposits include energy transferred directly or left on the ground; stolen energy counts enemy theft only. Mean in-game energy Δ averages each game’s own post-cycle energy difference across its duration, then weights all games equally. Final active and energy values are measured at each actual ending, so comparisons across time limits also reflect earlier termination.

Empire executed 175,159 affordable private-memory loads and 160,980 stores. Previous colonies allocate no private memory.

### Duration and seats

| Measure | Value |
| --- | --- |
| Mean match cycles | 5,994.7 |
| Mean decisive match cycles | 5,147.0 |
| First-seat victories | 0 |
| Second-seat victories | 1 |
| Cycle limit reached | 159 |
| Opponent has no active ants | 1 |

### Map-level points

Each map includes both seats of all ten pairings. This table helps identify whether rankings depend on one map.

| Map | Longstride | Shock Lancers | Vanguard | Federation | Empire |
| --- | --- | --- | --- | --- | --- |
| map-0 | 8 | 8 | 8 | 8 | 8 |
| map-1 | 8 | 8 | 8 | 8 | 8 |
| map-2 | 8 | 8 | 8 | 8 | 8 |
| map-3 | 8 | 10 | 7 | 8 | 8 |
| map-4 | 8 | 8 | 8 | 8 | 8 |
| map-5 | 8 | 8 | 8 | 8 | 8 |
| map-6 | 8 | 8 | 8 | 8 | 8 |
| map-7 | 8 | 8 | 8 | 8 | 8 |

### Colony class metrics

| Colony | Class | Born incl. initial | Child spawns | Harvest | Enemy theft | Enemy kills | Deposited | Marks | Moves |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Longstride | queen | 64 | 2,078 | 2,704,713 | 80,291 | 52 | 0 | 0 | 17,463 |
| Longstride | worker | 2,078 | 0 | 5,941,722 | 740,954 | 263 | 822,147 | 0 | 236,076 |
| Shock Lancers | queen | 64 | 731 | 1,957,518 | 168,481 | 47 | 0 | 0 | 12,089 |
| Shock Lancers | worker | 731 | 0 | 3,342,821 | 683,319 | 387 | 873,145 | 0 | 114,559 |
| Vanguard | queen | 64 | 1,924 | 1,823,771 | 52,115 | 29 | 0 | 0 | 11,768 |
| Vanguard | worker | 1,924 | 0 | 6,243,405 | 595,894 | 184 | 741,116 | 0 | 410,045 |
| Federation | queen | 64 | 1,988 | 2,491,884 | 22,059 | 21 | 0 | 0 | 11,645 |
| Federation | worker | 1,597 | 0 | 5,029,391 | 231,536 | 88 | 639,865 | 0 | 158,595 |
| Federation | scout | 1,463 | 0 | 6,084,838 | 0 | 0 | 0 | 346,315 | 404,738 |
| Federation | defender | 795 | 0 | 3,008,656 | 888,861 | 477 | 976,048 | 0 | 90,727 |
| Federation | sub-queen | 67 | 1,934 | 2,669,093 | 49,161 | 12 | 0 | 0 | 12,696 |
| Empire | queen | 64 | 1,803 | 2,603,685 | 136,730 | 23 | 0 | 0 | 9,268 |
| Empire | worker | 1,362 | 0 | 4,261,335 | 134,986 | 40 | 437,222 | 0 | 104,809 |
| Empire | scout | 1,573 | 0 | 5,725,471 | 0 | 0 | 0 | 318,403 | 356,806 |
| Empire | legionary | 704 | 0 | 2,510,460 | 659,001 | 411 | 707,551 | 0 | 53,723 |
| Empire | governor | 71 | 1,907 | 2,780,901 | 17,135 | 11 | 0 | 0 | 9,177 |

### Individual results

Full results with seeds, both seats, ending reason, terminal populations, energy integrals, per-class metrics and 1,000-cycle snapshots are in matches.json. Flat rows are in games.csv; aggregate CSVs contain standings, pairings and class totals.

---

## 24,000-cycle diagnostic report

**160 games** · 135 decisive (84.4%) · 25 draws. Each colony plays 64 games, 16 against each opponent.

### Standings

| Rank | Colony | W | D | L | Points | Win rate | Mean final energy Δ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Federation | 45 | 13 | 6 | 148 | 70.3% | +15,790.95 |
| 2 | Empire | 43 | 15 | 6 | 144 | 67.2% | +16,101.72 |
| 3 | Longstride | 23 | 10 | 31 | 79 | 35.9% | -6,495.59 |
| 4 | Shock Lancers | 19 | 11 | 34 | 68 | 29.7% | -5,304.67 |
| 5 | Vanguard | 5 | 1 | 58 | 16 | 7.8% | -20,092.41 |

Ranking uses 3 points for a win and 1 for a draw; in ties, wins, summed final energy differential, time-averaged energy differential, active-ant differential, living-ant differential, and stable ID. Energy is a diagnostic/tournament tie-break, not a match win condition.

### Head-to-head results

Each cell is the row colony’s wins–draws–losses in 16 games against the column colony.

| Row vs column | Longstride | Shock Lancers | Vanguard | Federation | Empire |
| --- | --- | --- | --- | --- | --- |
| Longstride | — | 10–1–5 | 13–0–3 | 0–5–11 | 0–4–12 |
| Shock Lancers | 5–1–10 | — | 14–0–2 | 0–4–12 | 0–6–10 |
| Vanguard | 3–0–13 | 2–0–14 | — | 0–0–16 | 0–1–15 |
| Federation | 11–5–0 | 12–4–0 | 16–0–0 | — | 6–4–6 |
| Empire | 12–4–0 | 10–6–0 | 15–1–0 | 6–4–6 | — |

### Head-to-head energy differential

Each cell is the mean final stored energy of the row colony minus the opponent, in energy units. Values are descriptive; rounds ending early contribute their actual terminal energy.

| Row vs column | Longstride | Shock Lancers | Vanguard | Federation | Empire |
| --- | --- | --- | --- | --- | --- |
| Longstride | — | +3,326.0 | +8,483.6 | -19,077.7 | -18,714.3 |
| Shock Lancers | -3,326.0 | — | +12,162.6 | -14,881.0 | -15,174.3 |
| Vanguard | -8,483.6 | -12,162.6 | — | -29,729.3 | -29,994.1 |
| Federation | +19,077.7 | +14,881.0 | +29,729.3 | — | -524.2 |
| Empire | +18,714.3 | +15,174.3 | +29,994.1 | +524.2 | — |

### Economy and combat

| Colony | Mean final energy | Mean in-game energy Δ | Mean active ants at end | Mean peak active | Births | Enemy ants killed | Energy harvested | Enemy energy stolen | Energy deposited |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Federation | 16,729.5 | +17,815.0 | 17.92 | 55.83 | 4,804 | 1,332 | 36,900,886 | 2,376,125 | 2,880,241 |
| Empire | 17,071.6 | +17,868.1 | 17.20 | 54.67 | 5,102 | 1,387 | 39,328,337 | 1,951,443 | 2,500,091 |
| Longstride | 4,417.7 | -10,093.9 | 3.56 | 26.02 | 3,075 | 702 | 13,561,777 | 1,432,289 | 1,320,033 |
| Shock Lancers | 4,519.8 | -8,357.0 | 2.30 | 11.91 | 865 | 989 | 8,878,421 | 1,729,715 | 1,726,953 |
| Vanguard | 253.1 | -17,232.2 | 0.20 | 24.98 | 2,111 | 408 | 9,936,386 | 917,411 | 1,001,069 |

Births exclude the initial queen. Counts are totals across each colony’s games. Deposits include energy transferred directly or left on the ground; stolen energy counts enemy theft only. Mean in-game energy Δ averages each game’s own post-cycle energy difference across its duration, then weights all games equally. Final active and energy values are measured at each actual ending, so comparisons across time limits also reflect earlier termination.

Empire executed 490,217 affordable private-memory loads and 445,403 stores. Previous colonies allocate no private memory.

### Duration and seats

| Measure | Value |
| --- | --- |
| Mean match cycles | 15,630.1 |
| Mean decisive match cycles | 14,080.1 |
| First-seat victories | 70 |
| Second-seat victories | 65 |
| Opponent has no active ants | 135 |
| Cycle limit reached | 25 |

### Map-level points

Each map includes both seats of all ten pairings. This table helps identify whether rankings depend on one map.

| Map | Longstride | Shock Lancers | Vanguard | Federation | Empire |
| --- | --- | --- | --- | --- | --- |
| map-0 | 9 | 8 | 3 | 19 | 18 |
| map-1 | 13 | 4 | 3 | 19 | 19 |
| map-2 | 8 | 15 | 1 | 18 | 11 |
| map-3 | 6 | 11 | 3 | 19 | 17 |
| map-4 | 9 | 10 | 0 | 19 | 21 |
| map-5 | 10 | 6 | 3 | 22 | 17 |
| map-6 | 13 | 3 | 3 | 19 | 21 |
| map-7 | 11 | 11 | 0 | 13 | 20 |

### Colony class metrics

| Colony | Class | Born incl. initial | Child spawns | Harvest | Enemy theft | Enemy kills | Deposited | Marks | Moves |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Longstride | queen | 64 | 3,075 | 4,352,515 | 270,716 | 174 | 0 | 0 | 45,961 |
| Longstride | worker | 3,075 | 0 | 9,209,262 | 1,161,573 | 528 | 1,320,033 | 0 | 417,331 |
| Shock Lancers | queen | 64 | 865 | 2,496,554 | 238,141 | 99 | 0 | 0 | 23,964 |
| Shock Lancers | worker | 865 | 0 | 6,381,867 | 1,491,574 | 890 | 1,726,953 | 0 | 259,054 |
| Vanguard | queen | 64 | 2,111 | 2,127,269 | 97,781 | 61 | 0 | 0 | 20,861 |
| Vanguard | worker | 2,111 | 0 | 7,809,117 | 819,630 | 347 | 1,001,069 | 0 | 545,777 |
| Federation | queen | 64 | 2,519 | 3,307,445 | 29,527 | 42 | 0 | 0 | 22,788 |
| Federation | worker | 1,952 | 0 | 8,384,941 | 296,190 | 161 | 997,674 | 0 | 302,159 |
| Federation | scout | 1,805 | 0 | 15,663,816 | 0 | 0 | 0 | 876,282 | 1,096,558 |
| Federation | defender | 978 | 0 | 6,340,593 | 1,936,846 | 1,105 | 1,882,567 | 0 | 224,072 |
| Federation | sub-queen | 69 | 2,285 | 3,204,091 | 113,562 | 24 | 0 | 0 | 19,234 |
| Empire | queen | 64 | 2,482 | 3,758,251 | 160,170 | 60 | 0 | 0 | 20,001 |
| Empire | worker | 1,860 | 0 | 8,692,544 | 184,221 | 140 | 851,785 | 0 | 241,673 |
| Empire | scout | 2,180 | 0 | 16,597,144 | 0 | 0 | 0 | 905,140 | 1,064,284 |
| Empire | legionary | 990 | 0 | 6,329,803 | 1,575,042 | 1,156 | 1,648,306 | 0 | 155,560 |
| Empire | governor | 72 | 2,620 | 3,950,595 | 32,010 | 31 | 0 | 0 | 16,654 |

### Individual results

Full results with seeds, both seats, ending reason, terminal populations, energy integrals, per-class metrics and 1,000-cycle snapshots are in matches.json. Flat rows are in games.csv; aggregate CSVs contain standings, pairings and class totals.
