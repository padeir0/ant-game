# Active-ant victory and tuned tournament replay

Authorized change: adopt the recommended resource/combat settings except use a 64×64 world, change defeat to zero active ants, and replay the tournament to compare champions.

## Implementation

- src/config.js: 64×64, obstacleScale 5.5 and threshold 0.18, resourceScale 4 and threshold −0.02, energy deposits 120–1400, minimum queen path distance 10, attack factor 0.65, harvest factor 0.30, move fee 1. Unmentioned settings unchanged.
- src/engine.js: determine defeat from positive-energy ant counts after all queued effects commit. Both inactive draws; if only one colony has active ants, it wins. No premature defeat during a cycle, no modification to individual coma/revival mechanics.
- tools/replay-tournament.js: re-run each exact historical match with the same candidate programs and seat assignments and seed strings under the updated configuration/engine. Generation two remains the 16 original mutants rather than remutating new parents. This keeps the comparison controlled. Historical results remain preserved.
- src/champions.js: exact tuned second-round top three programs are now default selectors. The old tournament runner is still available for a fresh evolutionary experiment with the new first-round parents.
- UI and specification updated to reflect the new rule and 64×64 grid.

## Results

480 actual matches, 240 per cohort. Historical results were 0 decisive games. Tuned round 1: 97 decisive, 143 draws; tuned round 2: 13 decisive, 227 draws. New initial-cohort top three: G1-14, G1-09, G1-10 (47 points each, nine wins, 20 draws, one loss).

| Rank | Candidate | Previous second-round rank | W–D–L | Points |
|---:|---|---:|---:|---:|
| 1 | G2-14 (Apex) | 15 | 3–27–0 | 36 |
| 2 | G2-13 (Vanguard) | 8 | 2–28–0 | 34 |
| 3 | G2-09 (Nimbus) | 1 | 1–29–0 | 32 |

Former G2-02 fell to 10th and G2-04 to 16th. Full standings, replay data, and configuration are in tournament/tuned/.

## Verification

All 30 tests passed, including new active-ant defeat/no-active draw behavior, same-cycle revival, approved configuration, and preservation of every historical pairing and program in the replay. Every tuned match's declared outcome is checked against its final active counts. The selected built-in class files match the exact new top three source programs; an archived tuned match was independently replayed exactly. Browser rendering remains unverified due to the previous missing browser executable, with the simulated DOM workflow passing.

The comparison establishes a shift in fitness rankings in the fixed population; it does not establish the rankings that would emerge from a newly mutated generation. The larger world still produces many draws at the cycle limit (227 of 240 in the second cohort).
