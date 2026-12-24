# Human-directed artificial selection — decision log

This experiment begins from the tuned second-cohort champions g2-14, g2-13, g2-09. Four subsequent cohorts each contain 16 **new** programs descended only from the immediately previous top three; prior entrants are archived rather than inserted into each new round. Each cohort runs a full mirrored round robin (240 games, 30 per contestant); 64×64 and all other tuned rules are unchanged. Ranking uses the established football points (3 win/1 draw), wins, final energy differential, mean energy differential, active population difference, living population difference, then ID. One map seed per unordered pair with both seat assignments; fresh seed schedule per round. No RNG is used to choose mutations. The game itself still uses its seeded map and ant randomness. `tools/selection-cohorts.js` records the explicit design patches and rationale for every child, evaluated only after the preceding round. Class code is compiled against the unchanged VM; queen size remains 8000 throughout.

## Baseline review → generation 1

The three tuned champions had six combined wins, zero losses, and 84 draws across their individual 30-match records. Four of six wins had zero aggregate energy theft (neither side attacked successfully). The original queen hatches randomly whenever it passes a small threshold, paying 36 for even failed spawn attempts, while workers harvest once or twice and then leave food. Quadrupling scan breadth also expands code and spawn cost. Starting from each of the three historical champions, I replaced the blind hatch/wander loops with reserve-aware queen behavior and resource-aware foraging variants, tested body size, combat scan breadth, fill threshold, local direction order inherited from the parent, and repeated attack validation. The original engine allows attacks on friendly ants, so a repeated attack rechecks the current enemy tag; even this cannot guarantee correctness after other simultaneous actions. See the sixteen individually reasoned mutation rows in the cohort file.

## Generation 1 → generation 2

| Parent | W–D–L | Final queen alive | Mean final active workers | Births / attempts | Mean enemy energy stolen per match |
|---|---|---:|---:|---:|---:|
| s1-03 Apex Grazer | 6–24–0 | 26/30 | 6.0 | 1023/1584 | 0 |
| s1-15 Nimbus Bulwark | 5–25–0 | 28/30 | 9.2 | 617/901 | 9143 |
| s1-04 Apex Raider | 5–25–0 | 20/30 | 7.4 | 653/1023 | 8402 |

Grazer won without any combat: starvation and economics are important. Larger workers and reserves dominated the small-worker Seeder and Pioneer. Raider's queen was the weakest of these three; all three wasted a large fraction of birth attempts. The next generation uses checked spawn directions (still subject to same-cycle conflicts), mostly larger queen reserves, variations in harvest cadence and defense, and a few local donation/revival experiments. No engine or rule changes. Action logs now include deposit attempts and donated/ground-deposited energy; round 1 did not use deposit and its original records are retained as produced.

## Generation 2 → generation 3

| Parent | W–D–L | Final queen alive | Mean final active workers | Births / attempts | Mean enemy energy stolen |
|---|---|---:|---:|---:|---:|
| s2-08 Bulwark Fortress | 1–29–0 | 30/30 | 9.6 | 488/502 | 1990 |
| s2-13 Raider Heavy | 1–29–0 | 28/30 | 9.3 | 473/479 | 4013 |
| s2-12 Raider Refit | 1–29–0 | 30/30 | 9.2 | 705/712 | 1988 |

Only 7/240 games were decisive, down from 54/240: more efficient survival produced many draws, and all finalists had equal points. Their births succeeded vastly more often (97–99%). Round-two nurse programs s2-04, s2-10, s2-15 had no losses, but placed outside the top three. The logs cannot identify whether each donation actually revived someone, only how much was transferred or cached, so keep donation exploratory. For the third cohort I targeted contact and energy theft: guarded dumping of surplus energy under oneself before attacking, early attacks (before harvest fills the storage), limited FIFO enemy-event pursuit, and variants in worker size/scan breadth. These tactics remain legal local instructions; pursuit may act on stale events and deposit may waste time or leave recoverable energy for an opponent. The aim is to make actual attacks useful, not to modify scoring or target maps.

## Generation 3 → generation 4

| Parent | W–D–L | Final queen alive | Mean final active workers | Births / attempts | Mean enemy energy stolen |
|---|---|---:|---:|---:|---:|
| s3-12 Refit Fast Predator | 1–29–0 | 30/30 | 7.5 | 640/643 | 4354 |
| s3-09 Heavy Shock Troops | 0–30–0 | 29/30 | 7.6 | 313/313 | 1455 |
| s3-16 Refit Conservative | 0–30–0 | 28/30 | 12.2 | 690/698 | 5812 |

Only one decisive game (s3-12 beat s3-10 Heavy Nomad at cycle 5214; the opponent had no living ants, Predator retained 14 active workers and 5285 queen energy). Two other champions won their ties on the established energy differential criterion. Event-pursuit candidates placed 12th–14th (the Heavy Nomad with one-event pursuit placed last), suggesting the stale-event overhead did not pay off in this cohort. The aggregate data do not prove the cause. Caching helped the sole winner, but high-theft candidates often drew and queen caching was rarely used. Round four keeps these three distinct successful branches: cache-and-attack, larger-body endurance, and food economy. I added optional same-bearing movement bursts with a harvest between steps to explore faster, varied inherited directional bias, tested donation again, and tried one fast attack variant without cache delay. No selection criterion or environment change.

## Generation 4 and final benchmark

Selection winners: s4-01 Predator Longstride (3–27–0), s4-07 Shock Lancers (1–29–0), s4-02 Predator Vanguard (1–29–0). Six matches were decisive. They all retained guarded energy caching before attacks and added three-step fallback mobility; the one no-cache rapid attack variant placed 13th, but these are multivariate mutations, not controlled ablations. The smaller Vanguard, medium Longstride, and heavy Lancers embody different size/energy tradeoffs. Against a new 41-opponent benchmark (all 32 historical contestants and 9 previous guided champions) the final three went 29–216–1 collectively. Against the historical field specifically, 25–167–0. The only loss involved Longstride and a previously successful heavy contestant; there was no combat, and Longstride queen movement succeeded only 10/420 attempts. See champions.md for strategy and limitations.
