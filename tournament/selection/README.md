# Guided artificial selection

Four new generations, 64 new colonies, 960 selection matches, plus 246 independent benchmark matches. The original 32 contestants remain archived (96 total). Each cohort uses the tuned 64×64 production engine with identical rules and scoring; each pair plays one map with mirrored seats. Explicit mutations follow each prior cohort’s top three and observed logs. No parent survives automatically into the next cohort; there are sixteen distinct new children each time.

## Evidence and results

| Generation | Decisive / 240 | Ranked top three (W–D–L) |
|---|---:|---|
| 1 | 54 | s1-03 Apex Grazer (6–24–0); s1-15 Nimbus Bulwark (5–25–0); s1-04 Apex Raider (5–25–0) |
| 2 | 7 | s2-08 Bulwark Fortress (1–29–0); s2-13 Raider Heavy (1–29–0); s2-12 Raider Refit (1–29–0) |
| 3 | 1 | s3-12 Refit Fast Predator (1–29–0); s3-09 Heavy Shock Troops (0–30–0); s3-16 Refit Conservative (0–30–0) |
| 4 | 6 | s4-01 Predator Longstride (3–27–0); s4-07 Shock Lancers (1–29–0); s4-02 Predator Vanguard (1–29–0) |

Read [champions.md](champions.md) for final strategy documentation, performance, lineage and caveats; [selection-log.md](selection-log.md) explains the reasoning from each previous cohort. The final benchmark is separate from selection, and all 32 original contestants plus nine prior guided champions were tested against every finalist.

## All standings

### Generation 1

| Rank | Contestant | Parent | W | D | L | Points | Final energy Δ |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | [s1-03 Apex Grazer](contestants/s1-03/colony.json) | g2-14 | 6 | 24 | 0 | 42 | 30960 |
| 2 | [s1-15 Nimbus Bulwark](contestants/s1-15/colony.json) | g2-09 | 5 | 25 | 0 | 40 | 164586 |
| 3 | [s1-04 Apex Raider](contestants/s1-04/colony.json) | g2-14 | 5 | 25 | 0 | 40 | 36096 |
| 4 | [s1-07 Vanguard Sentinel](contestants/s1-07/colony.json) | g2-13 | 6 | 20 | 4 | 38 | -24414 |
| 5 | [s1-09 Vanguard Tank](contestants/s1-09/colony.json) | g2-13 | 4 | 26 | 0 | 38 | 201632 |
| 6 | [s1-08 Vanguard Skirmisher](contestants/s1-08/colony.json) | g2-13 | 5 | 20 | 5 | 35 | -68695 |
| 7 | [s1-12 Nimbus Navigator](contestants/s1-12/colony.json) | g2-09 | 4 | 23 | 3 | 35 | -43188 |
| 8 | [s1-10 Vanguard Guard Queen](contestants/s1-10/colony.json) | g2-13 | 3 | 25 | 2 | 34 | 11956 |
| 9 | [s1-02 Apex Sprinter](contestants/s1-02/colony.json) | g2-14 | 4 | 21 | 5 | 33 | -96823 |
| 10 | [s1-13 Nimbus Wanderer](contestants/s1-13/colony.json) | g2-09 | 2 | 27 | 1 | 33 | 80773 |
| 11 | [s1-01 Apex Forager](contestants/s1-01/colony.json) | g2-14 | 2 | 26 | 2 | 32 | -63490 |
| 12 | [s1-05 Apex Nomad](contestants/s1-05/colony.json) | g2-14 | 1 | 29 | 0 | 32 | 219761 |
| 13 | [s1-14 Nimbus Harvester](contestants/s1-14/colony.json) | g2-09 | 3 | 20 | 7 | 29 | -55333 |
| 14 | [s1-11 Vanguard Economy](contestants/s1-11/colony.json) | g2-13 | 1 | 24 | 5 | 27 | -94753 |
| 15 | [s1-16 Nimbus Pioneer](contestants/s1-16/colony.json) | g2-09 | 2 | 20 | 8 | 26 | -115613 |
| 16 | [s1-06 Apex Seeder](contestants/s1-06/colony.json) | g2-14 | 1 | 17 | 12 | 20 | -183455 |

### Generation 2

| Rank | Contestant | Parent | W | D | L | Points | Final energy Δ |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | [s2-08 Bulwark Fortress](contestants/s2-08/colony.json) | s1-15 | 1 | 29 | 0 | 32 | 180072 |
| 2 | [s2-13 Raider Heavy](contestants/s2-13/colony.json) | s1-04 | 1 | 29 | 0 | 32 | 106595 |
| 3 | [s2-12 Raider Refit](contestants/s2-12/colony.json) | s1-04 | 1 | 29 | 0 | 32 | -2839 |
| 4 | [s2-04 Grazer Nurse](contestants/s2-04/colony.json) | s1-03 | 1 | 29 | 0 | 32 | -44568 |
| 5 | [s2-15 Raider Nurse](contestants/s2-15/colony.json) | s1-04 | 1 | 29 | 0 | 32 | -49806 |
| 6 | [s2-02 Grazer Deep Reserve](contestants/s2-02/colony.json) | s1-03 | 0 | 30 | 0 | 30 | 76685 |
| 7 | [s2-09 Bulwark Patrol](contestants/s2-09/colony.json) | s1-15 | 0 | 30 | 0 | 30 | 41348 |
| 8 | [s2-10 Bulwark Nurse](contestants/s2-10/colony.json) | s1-15 | 0 | 30 | 0 | 30 | 24483 |
| 9 | [s2-07 Bulwark Mobile](contestants/s2-07/colony.json) | s1-15 | 0 | 30 | 0 | 30 | 22850 |
| 10 | [s2-11 Bulwark Monarch](contestants/s2-11/colony.json) | s1-15 | 0 | 30 | 0 | 30 | 18549 |
| 11 | [s2-05 Grazer Armed](contestants/s2-05/colony.json) | s1-03 | 0 | 30 | 0 | 30 | 15678 |
| 12 | [s2-16 Raider Royal Guard](contestants/s2-16/colony.json) | s1-04 | 0 | 30 | 0 | 30 | -4607 |
| 13 | [s2-03 Grazer Fast Harvest](contestants/s2-03/colony.json) | s1-03 | 0 | 30 | 0 | 30 | -65442 |
| 14 | [s2-06 Grazer Rush](contestants/s2-06/colony.json) | s1-03 | 0 | 30 | 0 | 30 | -103086 |
| 15 | [s2-14 Raider Scout](contestants/s2-14/colony.json) | s1-04 | 1 | 26 | 3 | 29 | -8356 |
| 16 | [s2-01 Grazer Careful Birth](contestants/s2-01/colony.json) | s1-03 | 1 | 25 | 4 | 28 | -207556 |

### Generation 3

| Rank | Contestant | Parent | W | D | L | Points | Final energy Δ |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | [s3-12 Refit Fast Predator](contestants/s3-12/colony.json) | s2-12 | 1 | 29 | 0 | 32 | -7666 |
| 2 | [s3-09 Heavy Shock Troops](contestants/s3-09/colony.json) | s2-13 | 0 | 30 | 0 | 30 | 172819 |
| 3 | [s3-16 Refit Conservative](contestants/s3-16/colony.json) | s2-12 | 0 | 30 | 0 | 30 | 137949 |
| 4 | [s3-08 Heavy Drainer](contestants/s3-08/colony.json) | s2-13 | 0 | 30 | 0 | 30 | 114904 |
| 5 | [s3-14 Refit Cooperative Assault](contestants/s3-14/colony.json) | s2-12 | 0 | 30 | 0 | 30 | 42216 |
| 6 | [s3-06 Fortress Endurance](contestants/s3-06/colony.json) | s2-08 | 0 | 30 | 0 | 30 | 37189 |
| 7 | [s3-01 Fortress Drain Guard](contestants/s3-01/colony.json) | s2-08 | 0 | 30 | 0 | 30 | 919 |
| 8 | [s3-05 Fortress Resupply](contestants/s3-05/colony.json) | s2-08 | 0 | 30 | 0 | 30 | -3957 |
| 9 | [s3-04 Fortress Royal Raid](contestants/s3-04/colony.json) | s2-08 | 0 | 30 | 0 | 30 | -25185 |
| 10 | [s3-15 Refit Sweeper](contestants/s3-15/colony.json) | s2-12 | 0 | 30 | 0 | 30 | -48284 |
| 11 | [s3-03 Fortress Interceptor](contestants/s3-03/colony.json) | s2-08 | 0 | 30 | 0 | 30 | -53872 |
| 12 | [s3-13 Refit Explorer](contestants/s3-13/colony.json) | s2-12 | 0 | 30 | 0 | 30 | -76282 |
| 13 | [s3-07 Heavy Pursuer](contestants/s3-07/colony.json) | s2-13 | 0 | 30 | 0 | 30 | -84515 |
| 14 | [s3-02 Fortress Stalker](contestants/s3-02/colony.json) | s2-08 | 0 | 30 | 0 | 30 | -92459 |
| 15 | [s3-11 Heavy Hunter Queen](contestants/s3-11/colony.json) | s2-13 | 0 | 30 | 0 | 30 | -113408 |
| 16 | [s3-10 Heavy Nomad](contestants/s3-10/colony.json) | s2-13 | 0 | 29 | 1 | 29 | -368 |

### Generation 4

| Rank | Contestant | Parent | W | D | L | Points | Final energy Δ |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | [s4-01 Predator Longstride](contestants/s4-01/colony.json) | s3-12 | 3 | 27 | 0 | 36 | 27255 |
| 2 | [s4-07 Shock Lancers](contestants/s4-07/colony.json) | s3-09 | 1 | 29 | 0 | 32 | 206054 |
| 3 | [s4-02 Predator Vanguard](contestants/s4-02/colony.json) | s3-12 | 1 | 29 | 0 | 32 | -79389 |
| 4 | [s4-08 Shock Medium](contestants/s4-08/colony.json) | s3-09 | 1 | 28 | 1 | 31 | -93470 |
| 5 | [s4-11 Shock Royal Patrol](contestants/s4-11/colony.json) | s3-09 | 0 | 30 | 0 | 30 | 499568 |
| 6 | [s4-09 Shock Forage](contestants/s4-09/colony.json) | s3-09 | 0 | 30 | 0 | 30 | 145173 |
| 7 | [s4-14 Conservative Heavy](contestants/s4-14/colony.json) | s3-16 | 0 | 30 | 0 | 30 | 37642 |
| 8 | [s4-16 Conservative Balanced](contestants/s4-16/colony.json) | s3-16 | 0 | 30 | 0 | 30 | 27916 |
| 9 | [s4-12 Conservative Expedition](contestants/s4-12/colony.json) | s3-16 | 0 | 30 | 0 | 30 | -3680 |
| 10 | [s4-04 Predator Northbound](contestants/s4-04/colony.json) | s3-12 | 0 | 30 | 0 | 30 | -73131 |
| 11 | [s4-15 Conservative Hasty](contestants/s4-15/colony.json) | s3-16 | 0 | 30 | 0 | 30 | -206226 |
| 12 | [s4-03 Predator Ambusher](contestants/s4-03/colony.json) | s3-12 | 0 | 30 | 0 | 30 | -208988 |
| 13 | [s4-10 Shock Rapid Attack](contestants/s4-10/colony.json) | s3-09 | 0 | 29 | 1 | 29 | 54962 |
| 14 | [s4-13 Conservative Relay](contestants/s4-13/colony.json) | s3-16 | 0 | 29 | 1 | 29 | -42553 |
| 15 | [s4-06 Predator High Guard](contestants/s4-06/colony.json) | s3-12 | 0 | 29 | 1 | 29 | -141274 |
| 16 | [s4-05 Predator Rescue](contestants/s4-05/colony.json) | s3-12 | 0 | 28 | 2 | 28 | -149859 |

## Reproduce

From the project root (Node.js, no dependencies):

```sh
for n in 1 2 3 4; do
  node tools/selection-cohorts.js "$n"
  node tools/selection-runner.js "$n" 8
done
node tools/selection-benchmark.js 8
node tools/selection-export.js
node tools/embed-champions.js
npm test
```

The numeric argument 8 is worker-thread count; using fewer threads does not change outcomes. Cohorts are generated from explicit hand-authored parameter deltas and tactical code changes; no stochastic genetic mutation. Match seeds are fixed and fresh per unordered pair and generation, with mirrored seats. Re-running overwrites these generated selection result files with reproducible results (generation one archives originally omitted deposit fields, now recorded as zeros). The old tournament directories are not rewritten.

## Files

- `cohort-N.json`: complete 16 entrants with class source, parent, inherited parameters, authored patch and rationale.
- `generation-N.json`: entrants, all 240 actual match outcomes, end state, energy integral, global action totals, per-team queen/worker action counts and energy flows, snapshots at 0, 1000, 2000, … and final cycle, standings and aggregate diagnostics. These are fight summaries, not a full per-instruction trace.
- `benchmark.json`: all 246 independent games, results and same diagnostics.
- `contestants.json` and `contestants/ID/`: all 96 contestants indexed, original and guided, with separate editable class source and metadata. Read source or paste it into editor class files; historical entrants are not additional default selectors.
- `champions.json` and `summary.json`: final three source programs and aggregate results.

No game parameters or engine logic changed. Action instrumentation runs only in the offline tournament tool, and the actual production simulator executes every match.
