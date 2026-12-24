# 64×64 active-ant threshold — controlled tournament replay

Exactly the historical 480 pairings were replayed using the same 32 colony programs, world seed strings, and mirrored seats. The default configuration changed from the old 48×32 map to 64×64 and the other approved tuning changes; consequently, the generated terrain and energy on a given seed differ. The historical second-generation entrants were kept fixed, not re-mutated from the new first-round standings. This isolates the effects of the rule and configuration changes on existing contenders.

## Changes

- Victory after the complete cycle commit: the only colony with any active (positive-energy) ants wins. If neither is active, draw; if both are active at the 6,000-cycle cap, draw. Comatose ants remain physically present and can be revived while a match is in progress.
- Arena: 64×64, obstacleScale 5.5, obstacleThreshold 0.18, resourceScale 4, resourceThreshold −0.02, resourceMin 120, resourceMax 1400, queenDistance 10, unchanged resourceDistance 4.
- Transfer coefficients: attack 0.65, harvest 0.30; deposit unchanged. Movement fee 1. Other tuning, queen body size, and opcode fees remain unchanged.

## Outcomes

| Tournament | Decisive games | Draws | Mean cycles | Mean killed | Mean energy stolen | Mean spawned |
|---|---:|---:|---:|---:|---:|---:|
| Historical generation 1 | 0 | 240 | 4864 | 1.27 | 901 | 50.7 |
| Historical generation 2 | 0 | 240 | 5655 | 1.70 | 3265 | 37.5 |
| Tuned generation 1 | 97 | 143 | 5259 | 2.06 | 3590 | 99.0 |
| Tuned generation 2 | 13 | 227 | 5925 | 3.15 | 18390 | 75.5 |

110 of 480 tuned matches were decisive (22.9%), compared with zero in the original tournament. In the larger arena, the original second-generation strategies usually remain active through the cycle cap: 227 of 240 matches still draw. This is a controlled comparison of the existing strategies, not an assertion that the new settings independently caused each change or that a fresh evolutionary cohort would perform identically.

## Generation 1 standings

| Rank | ID | Previous rank | W | D | L | Points | Final energy Δ |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | g1-14 | 3 | 9 | 20 | 1 | 47 | 130152 |
| 2 | g1-09 | 5 | 9 | 20 | 1 | 47 | 92625 |
| 3 | g1-10 | 13 | 9 | 20 | 1 | 47 | 5278 |
| 4 | g1-13 | 2 | 8 | 22 | 0 | 46 | 126590 |
| 5 | g1-11 | 12 | 9 | 18 | 3 | 45 | 13525 |
| 6 | g1-15 | 1 | 8 | 18 | 4 | 42 | 84612 |
| 7 | g1-05 | 11 | 5 | 23 | 2 | 38 | -37755 |
| 8 | g1-12 | 10 | 5 | 21 | 4 | 36 | -14048 |
| 9 | g1-04 | 8 | 6 | 17 | 7 | 35 | -39285 |
| 10 | g1-16 | 6 | 4 | 22 | 4 | 34 | 67178 |
| 11 | g1-06 | 9 | 4 | 20 | 6 | 32 | -39443 |
| 12 | g1-02 | 16 | 7 | 9 | 14 | 30 | -87775 |
| 13 | g1-08 | 4 | 3 | 19 | 8 | 28 | -43106 |
| 14 | g1-01 | 15 | 4 | 12 | 14 | 24 | -97182 |
| 15 | g1-07 | 14 | 3 | 15 | 12 | 24 | -67255 |
| 16 | g1-03 | 7 | 4 | 10 | 16 | 22 | -94111 |

## Generation 2 standings

| Rank | ID | Previous rank | W | D | L | Points | Final energy Δ |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | g2-14 | 15 | 3 | 27 | 0 | 36 | -23397 |
| 2 | g2-13 | 8 | 2 | 28 | 0 | 34 | 22815 |
| 3 | g2-09 | 1 | 1 | 29 | 0 | 32 | 2899 |
| 4 | g2-05 | 12 | 1 | 29 | 0 | 32 | -77041 |
| 5 | g2-10 | 10 | 1 | 28 | 1 | 31 | 50273 |
| 6 | g2-12 | 4 | 1 | 28 | 1 | 31 | 24624 |
| 7 | g2-07 | 9 | 1 | 28 | 1 | 31 | -33157 |
| 8 | g2-15 | 6 | 1 | 27 | 2 | 30 | 89409 |
| 9 | g2-03 | 16 | 1 | 27 | 2 | 30 | -34274 |
| 10 | g2-02 | 2 | 0 | 30 | 0 | 30 | 87388 |
| 11 | g2-16 | 13 | 0 | 30 | 0 | 30 | -24334 |
| 12 | g2-11 | 14 | 0 | 30 | 0 | 30 | -44542 |
| 13 | g2-06 | 5 | 0 | 30 | 0 | 30 | -56991 |
| 14 | g2-01 | 7 | 1 | 26 | 3 | 29 | 15487 |
| 15 | g2-08 | 11 | 0 | 29 | 1 | 29 | 2091 |
| 16 | g2-04 | 3 | 0 | 28 | 2 | 28 | -1250 |

## Built-in defaults at the time of this replay

| Rank | Colony | Program | Previous rank | W–D–L | Points |
|---:|---|---|---:|---:|---:|
| 1 | Apex (G2-14) | g2-14 | 15 | 3–27–0 | 36 |
| 2 | Vanguard (G2-13) | g2-13 | 8 | 2–28–0 | 34 |
| 3 | Nimbus (G2-09) | g2-09 | 1 | 1–29–0 | 32 |

The former first-place G2-09 is now third. Former G2-02 (second) and G2-04 (third) rank tenth and sixteenth respectively.

## Reproduce

```sh
node tools/replay-tournament.js
node tools/embed-champions.js tournament/tuned/champions.json
npm test
```

The preserved baseline inputs are in the parent tournament directory. This tuned directory records complete match results, unchanged entrants, final standings, the actual configuration, and selected champion source. To evolve a new cohort from the newly ranked initial parents rather than replay the old descendants, run `node tools/tournament.js` (writes to tournament/new-evolution by default) as a separate experiment.

The current built-ins are from the later four-generation guided selection; see [selection/README.md](../selection/README.md). The historical embedding command above intentionally restores these earlier defaults.
