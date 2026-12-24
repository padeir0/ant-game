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
