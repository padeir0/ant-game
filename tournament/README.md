# Historical two-generation colony tournament

This directory records the original 48×32, living-ant-victory baseline experiment. These original results and cohorts are preserved for comparison. The new 64×64 active-ant-victory replay is documented in tuned/README.md. To recompute these exact historical records, use the engine and defaults at Git commit 9231d31.

**Reproduction seed:** ant-evolution-v1  
**Matches:** 240 per generation, 480 total; 30 per entrant.  
**Rules:** Original Ant Game engine and settings at the historical tournament, including 6,000-cycle match cap. Every initial queen has 8,000 energy.

## Method

The first generation crosses four worker sizes (200, 310, 450, 650) with four versions of a shared controller family. Genes determine the number and arrangement of enemy checks, food checks, harvest cadence, double hits, queen harvest cadence, reserve, and scan orientation. Every entrant is assembled and run as actual game-language code, not as native JavaScript policy.

For each unordered pairing, one deterministic map seed is generated and two matches are played with the competitors swapped. Each entrant therefore plays 15 distinct pairings and 30 games. All instruction, spawning, terrain, and termination rules are exactly the normal game rules. The scoring rule was fixed before execution: 3 points for an official win, 1 for a draw, 0 for a loss; break ties by wins, cumulative end-of-game energy difference, cumulative time-average energy difference, final active-ant differential, final living-ant differential, then ID. Energy difference is own minus opponent and is summed across all 30 games.

The three selected parents each generate mutated offspring by changing 2–3 randomly selected genes (with clamping at bounds); the first parent contributes six and the next two contribute five each. All 16 child gene sets and class programs are distinct from one another. The second round uses new, deterministic map seeds, not the first round's maps.

## Generation 1

All 240 games drew (158 no active ants remain; 82 cycle limit reached). Ranked by the predeclared tie-breaker.

| Place | Colony | Parent | W–D–L | Pts | Final energy Δ | Mean-cycle energy Δ* | Worker size | Threat scans | Food checks |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | g1-15 | — | 0–30–0 | 30 | 15986 | 53166 | 650 | 6 | 2 |
| 2 | g1-13 | — | 0–30–0 | 30 | 12095 | 35837 | 650 | 2 | 0 |
| 3 | g1-14 | — | 0–30–0 | 30 | 4734 | 41873 | 650 | 4 | 1 |
| 4 | g1-08 | — | 0–30–0 | 30 | 2108 | -7172 | 310 | 8 | 3 |
| 5 | g1-09 | — | 0–30–0 | 30 | 1066 | 16462 | 450 | 2 | 0 |
| 6 | g1-16 | — | 0–30–0 | 30 | 891 | 30796 | 650 | 8 | 3 |
| 7 | g1-03 | — | 0–30–0 | 30 | -1599 | -26260 | 200 | 6 | 2 |
| 8 | g1-04 | — | 0–30–0 | 30 | -1656 | -33784 | 200 | 8 | 3 |
| 9 | g1-06 | — | 0–30–0 | 30 | -1914 | -2449 | 310 | 4 | 1 |
| 10 | g1-12 | — | 0–30–0 | 30 | -2340 | 5413 | 450 | 8 | 3 |
| 11 | g1-05 | — | 0–30–0 | 30 | -2564 | -6166 | 310 | 2 | 0 |
| 12 | g1-11 | — | 0–30–0 | 30 | -3083 | -1206 | 450 | 6 | 2 |
| 13 | g1-10 | — | 0–30–0 | 30 | -3986 | -5900 | 450 | 4 | 1 |
| 14 | g1-07 | — | 0–30–0 | 30 | -4178 | -22814 | 310 | 6 | 2 |
| 15 | g1-01 | — | 0–30–0 | 30 | -5258 | -36474 | 200 | 2 | 0 |
| 16 | g1-02 | — | 0–30–0 | 30 | -10302 | -41320 | 200 | 4 | 1 |

## Generation 2

All 240 games drew (166 cycle limit reached; 74 no active ants remain). Ranked by the same predeclared tie-breaker.

| Place | Colony | Parent | W–D–L | Pts | Final energy Δ | Mean-cycle energy Δ* | Worker size | Threat scans | Food checks |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | g2-09 | g1-14 | 0–30–0 | 30 | 7686 | 1163 | 650 | 4 | 0 |
| 2 | g2-02 | g1-13 | 0–30–0 | 30 | 5999 | 10834 | 650 | 1 | 0 |
| 3 | g2-04 | g1-15 | 0–30–0 | 30 | 5159 | 23278 | 755 | 6 | 2 |
| 4 | g2-12 | g1-14 | 0–30–0 | 30 | 4684 | 12170 | 730 | 4 | 1 |
| 5 | g2-06 | g1-14 | 0–30–0 | 30 | 3603 | 11161 | 725 | 5 | 1 |
| 6 | g2-15 | g1-14 | 0–30–0 | 30 | 3596 | 15692 | 690 | 2 | 1 |
| 7 | g2-01 | g1-15 | 0–30–0 | 30 | 1372 | -572 | 650 | 6 | 3 |
| 8 | g2-13 | g1-15 | 0–30–0 | 30 | 251 | -9031 | 650 | 6 | 2 |
| 9 | g2-07 | g1-15 | 0–30–0 | 30 | 122 | -10314 | 650 | 6 | 1 |
| 10 | g2-10 | g1-15 | 0–30–0 | 30 | -1061 | 5614 | 650 | 6 | 2 |
| 11 | g2-08 | g1-13 | 0–30–0 | 30 | -2516 | -6116 | 650 | 1 | 0 |
| 12 | g2-05 | g1-13 | 0–30–0 | 30 | -3001 | -35718 | 595 | 2 | 0 |
| 13 | g2-16 | g1-15 | 0–30–0 | 30 | -3785 | 2470 | 650 | 6 | 1 |
| 14 | g2-11 | g1-13 | 0–30–0 | 30 | -4931 | -8315 | 650 | 2 | 0 |
| 15 | g2-14 | g1-13 | 0–30–0 | 30 | -7917 | -8480 | 650 | 2 | 0 |
| 16 | g2-03 | g1-14 | 0–30–0 | 30 | -9261 | -3837 | 570 | 3 | 1 |

*Mean-cycle energy Δ is the sum over games of each contestant's per-cycle mean living-ant energy minus that of the opponent, rounded in this table. Exact values are retained in the JSON records.

## Embedded defaults

| Rank | Default name | Candidate | Parent | End-of-game energy Δ (30 games) |
|---:|---|---|---|---:|
| 1 | Apex (G2-09) | g2-09 | g1-14 | 7686 |
| 2 | Vanguard (G2-02) | g2-02 | g1-13 | 5999 |
| 3 | Nimbus (G2-04) | g2-04 | g1-15 | 5159 |

These are the top-ranked strategies, not match winners: every recorded game was officially a draw. Total elimination is difficult because comatose remnants still count as living ants. The tie-break measures energy retention rather than proven lethal superiority. The two rounds face different opponent populations and maps, so the data does not establish that mutation improved absolute performance over the parents. The underlying game rules were deliberately not altered to manufacture wins.

## Reproduce

From the repository root, run:

```sh
node tools/tournament.js --maps=1 --seed=ant-evolution-v1
node tools/embed-champions.js
npm test
```

The two generation JSON files contain all 32 class programs, full match logs, and standings; summary.json contains tuning, ranking, and champion source; champions.json contains the selected three programs. The embedding script generates src/champions.js, which the application loads as its built-in default colony list. The former Wanderers and Sentinels remain available programmatically via legacyBuiltins() for comparison.

For the later four-generation artificial selection and all 96 archived original/new contestants, see [selection/README.md](selection/README.md).
