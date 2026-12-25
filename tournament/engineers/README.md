# Engineers — sixth playable colony

**Base:** 15650ae. All new decisions are policy-level; VM, map generation, action fees, build arbitration, reproduction, resource accounting and victory rules remain unchanged. The five previous playable policies and every historical dataset are preserved. Engineers is selectable in the standalone browser game and its six files can be duplicated/edited. Active Builders have a small light square at their center on the canvas.

## Roles and costs

| Class | Size | Memory | Instructions | Spawn cost | Responsibility |
|---|---:|---:|---:|---:|---|
| queen | 8,000 | 16 | 224 | 8,295 | Reproduction, foraging, emergency legionaries, aid requests |
| worker | 1,150 | 20 | 210 | 1,419 | Empire foraging, priority aid, ordinary donations |
| scout | 700 | 32 | 72 | 793 | Unchanged Empire scout and expiring food marks |
| legionary | 2,400 | 15 | 183 | 2,611 | Unchanged Empire defense and remembered hostile bearing |
| builder | 2,500 | 14 | 469 | 3,642 | Earthworks, navigation, refuel requests |
| governor | 4,500 | 17 | 229 | 4,807 | Mobile reproductive center, adaptive brood and aid requests |

### Builder decision loop

1. Harvest twice; if below 1,900 energy, broadcast a request to all eight immediately adjacent tiles.
2. Above the construction reserve (1,050), scan the adjacent structural tags for a hostile ant. For a detected enemy, seek sand in the rear half-plane and an open, zero-energy flank facing the enemy. Shift one block toward the flank. If no legal wall is found, forage rather than attack.
3. Otherwise poll one message. If it is a valid brood request from an adjacent currently friendly position, face away from that position and apply the same rear-to-flank rule. The source flanks are near the brood and the destination is on the outer perimeter, so the move frees an inner tile and adds an outer obstacle.
4. If no wall job is selected, harvest on a productive tile when below 2,100 energy, then seek visible adjacent food or navigate. The first 13 memory cells store exact position keys in a direct-mapped cache; cell 13 stores the last bearing+1. A new origin continues the bearing; a revisited origin resamples a non-center direction.
5. If the chosen direction is sand, check the two lateral tiles for open ground and zero energy; at adequate energy execute the passage build, then attempt to move into the vacated tile. Otherwise try ordinary movement or resample on the next loop.

The builder moves only existing sand. It does not create matter; walls are accumulated individual sand tiles. It does not know the full map or guarantee connected routes after construction. Tile checks are separate instructions and may be stale when an action commits; the engine still enforces source/destination occupancy and contests.

### Food support protocol

A requester at (x,y) transmits base + x + 128*y. Builder base = 16,384; queen/governor base = 32,768. The maximum world dimensions fit this encoding. Requests are broadcast to adjacent tiles using eight individual sends, not global communication. Request thresholds: builder <1,900, queen <6,200, governor <3,200.

A worker harvests and checks immediate threats first, then polls a single inbox item before its ordinary donation path. It rejects values outside the request range and noninteger payloads, computes the difference from its current coordinate key, accepts only one of the eight adjacent differences and checks that the indicated tile is friendly. If the worker has at least 680 energy when tested it attempts to deposit 350 energy (subject to the existing transfer cap and receiver space). After a priority deposit it returns to harvest, skipping the ordinary 120-energy donation for that iteration.

Requests are advisory: a sender may have moved, inbox messages can be stale, and the VM exposes neither sender identity nor authenticated role. A friendly replacement or a last-moment change can receive energy; delivery is not guaranteed.

### Adaptive brood

Queen schedule: worker, scout, builder, worker, legionary, governor, worker, scout. Governor schedule: worker, scout, builder, worker, legionary, scout. Both retain memory of the brood cursor, Empire navigation and emergency legionary logic. Their base reserves are 2,250 and 650, respectively. Before attempting the builder slot, local evidence must include adjacent sand or ground energy >260 on an adjacent/current tile; if absent or the builder plus reserve is unaffordable, hatch a scout instead. This prevents automatic construction investment on the tested sparse Desert starts, without revealing the map type. Reproduction thresholds reflect default coefficients and generated class costs; if custom settings change the coefficient substantially, regenerate/recalibrate the program.

## Real match results

Pilot (pilot.json): 30 matches, one seed per map type, five opponents, swapped seats. Initial earthworks were mostly path clearing and the expensive early builder was poorly suited to Desert. The final policy adds brood-anchored perimeter work, lateral path clearing, the sand/energy spawn gate, and earlier aid requests.

Final (benchmark.json): **60 matches**, two seeds per map type, every prior opponent twice per seed (seat reversal). Seed engineers-v1-0 is the matched pilot seed; engineers-v1-1 is a fresh holdout. All matches use the 24,000-cycle cap and actual production-engine actions. No runtime faults. Reports are exploratory, not a ranking robust to random maps.

| Map | Pilot W–D–L | Final same seed | Holdout | Final W–D–L | Builders born | Paths | Walls | Priority queen aid | Priority builder aid |
|---|---|---|---|---|---:|---:|---:|---:|---:|
| Rich Cave | 7–2–1 | 5–4–1 | 3–6–1 | 8–10–2 | 20 | 11 | 3 | 26,950 | 700 |
| Desert | 1–0–9 | 0–0–10 | 2–0–8 | 2–0–18 | 0 | 0 | 0 | 1,750 | 0 |
| Maze | 4–0–6 | 5–0–5 | 5–0–5 | 10–0–10 | 10 | 10 | 0 | 8,750 | 0 |

Final overall: 20 wins, 10 draws, 30 losses; 30 builders born, 21 successful passage moves and 3 successful wall moves. 107 successful priority queen transfers (37,450 energy) and 2 successful priority builder transfers (700 energy). Ordinary Empire-style worker aid also supplied 2,039 energy to builders. No governor was born during the 60 final matches; controlled tests prove that governor can spawn builders and broadcast aid, but governor production is unverified in competitive matches. The adaptive guard avoided builders on both Desert seeds, but Engineers remained weak there (2 wins of 20, 0 on the matched pilot seed). Final same-seed Rich Cave points decreased from 23 to 19, Maze increased from 12 to 15, and Desert decreased from 3 to 0; the selected final policy implements broader construction behavior, not a performance-optimal tournament policy.

### Per-opponent final results (Engineers W–D–L)

| Opponent | Rich Cave | Desert | Maze |
|---|---|---|---|
| Predator Longstride | 2–2–0 | 0–0–4 | 1–0–3 |
| Shock Lancers | 2–2–0 | 0–0–4 | 2–0–2 |
| Predator Vanguard | 4–0–0 | 0–0–4 | 2–0–2 |
| Federation | 0–3–1 | 1–0–3 | 3–0–1 |
| Empire | 0–3–1 | 1–0–3 | 2–0–2 |

## Reproduce and inspect

- Run node tools/engineers-colony.js to regenerate the exact final source module and colonies/*.ant from frozen Empire lineage and current generator.
- Run node tools/engineers-benchmark.js --maps=2 --seed=engineers-v1 --out=tournament/engineers/replay.json to reproduce the final sample. The observer instruments births, successful passage/wall actions and actual transfers without modifying the game. The test suite independently replays one final game per map and compares observed outcomes with the plain simulation. Use the embedded pilot contestants to replay the initial policy.
- Open index.html, select Engineers, choose Rich Cave or Maze and restart. Increase speed, inspect the white-centered Builder and the Sand moved statistic. Duplicate Engineers to edit the six classes.
- npm test: 83 tests passed locally (72 at base), including deterministic construction, aid, spawn gating, stale requests, historical reproduction and standalone UI controls. Real browser visual validation is pending because the installed Chromium launcher lacks its actual executable.
