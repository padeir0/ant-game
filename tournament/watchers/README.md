# Stage 16 — Watchers and visual coordination

The new default VM exposes motion-only eyesight and receiver-range visual broadcasts. See the repository README and decisions D63–D68 for the exact language, cycle, range, fee and queue contracts. The old stage-15 policies and configuration remain archived. The new visual rules apply to all seven current colonies.

## Policies

The five non-communicating previous colonies are unchanged and default blind. Engineers' worker and builder purchase radius 1 (+20 energy per spawn), while queen/governor send simple refuel-request payloads (32768 or 16384) with radius 0. Helpers use actual sender coordinates provided by `recv`, then verify that the target is adjacent and currently friendly. Construction still uses the original local rules. The changed code lengths and eyesight costs are reflected in brood thresholds.

Watchers uses a Vanguard-derived mobile local-foraging core, with three classes and a distributed, unauthenticated numeric protocol. No global map, shared memory, remote food inspection or changes to attack or reproduction mechanics.

| Role | Body energy | Range | Vision cost | Instruction count | Full spawn cost |
|---|---:|---:|---:|---:|---:|
| Queen | 8,000 | 0 | 0 | 218 | 8,274 |
| Worker | 1,300 | 3 (7×7) | 540 | 233 | 2,148 |
| Coordinator | 2,200 | 4 (9×9) | 1,280 | 195 | 3,707 |

Queen attempts to produce a coordinator first when affordable, then on every fifth brood slot (falling back to a worker when necessary); reserve target 1,900. Workers report rich current food (>400 ground energy) with broadcast 70001. Coordinators receive these reports over their wider eyesight, relay the true sender coordinates encoded as `100000+x+128*y`, and relay enemy movement sightings as `200000+x+128*y`. Their own rich food location can also be reported. Workers that lack nearby food process relayed food cues; a sufficiently energized worker follows enemy cues. They calculate one local step toward a target, use free position/comparison instructions to detect failed progress, then return to local foraging or combat. Coordinates are stale-able cues, not guarantees of food or enemy presence. Coordinators keep shorter exploration bursts (four groups in full-energy mode, two when hungry), so they work more locally. A coordinator polls up to three motion events per decision pass and broadcasts the first enemy it sees.

## Training and holdout

The three training variants were evaluated against Vanguard, Empire and Engineers, all three presets, one seed `watchers-train-v1-0` and Watchers in seat zero; nine games per variant, 27 in total. The raw pilot includes exact variant parameters. Variant C (larger workers, range 3, coordinator range 4, every fifth brood slot) was selected by win/draw/loss score (2W/7D/0L against A 0W/9D/0L and B 0W/7D/2L). These training games were excluded from holdout.

The final benchmark evaluated Watchers against each of the six current opponents across Rich Cave, Desert and Maze, with two previously unused seeds (`watchers-holdout-v1-0`, `watchers-holdout-v1-1`) and both starting seats: **72 real engine matches** with unchanged 24,000-cycle cap. Both sides use exactly the same new visual rules; only Engineers migrated code. Each run asserts energy conservation and fee reconciliation, and rejects runtime faults. `benchmark.json` archives policies, profile, schedule, results, energy, population, movement, construction, explicit event/queue counts and Watchers' executed message types.

## Results

| Opponent | Wins | Draws | Losses | Watchers mean final energy | Opponent mean final energy |
|---|---:|---:|---:|---:|---:|
| Longstride | 0 | 12 | 0 | 19,818 | 17,113 |
| Shock Lancers | 0 | 11 | 1 | 10,962 | 45,939 |
| Vanguard | 3 | 9 | 0 | 35,441 | 6,386 |
| Federation | 2 | 8 | 2 | 14,222 | 14,155 |
| Empire | 0 | 8 | 4 | 3,653 | 90,692 |
| Engineers | 2 | 10 | 0 | 27,267 | 6,846 |
| **Total** | **7** | **58** | **7** | — | — |

| Map | Wins | Draws | Losses |
|---|---:|---:|---:|
| rich-cave | 1 | 20 | 3 |
| desert | 6 | 14 | 4 |
| maze | 0 | 24 | 0 |

Watchers deployed at least one live coordinator in every match; maximum eight live coordinators and 94 awake ants. The visual system was actually exercised:

| Metric (Watchers total, 72 games) | Value |
|---|---:|
| Movement events delivered | 1,153,873 |
| Sense events consumed | 31,267 |
| Movement events dropped on overflow | 963,903 |
| Broadcasts executed | 33,665 |
| Messages received | 15,798 |
| Messages consumed | 15,373 |
| Inbox overflows | 0 |
| Worker food reports | 24,545 |
| Coordinator food relays | 2,746 |
| Coordinator threat relays | 6,374 |


No runtime faults were observed. The benchmark records aggregate queue activity; targeted integration tests additionally establish that a worker actually follows a relayed food target and that an enemy movement outside worker eyesight produces a coordinator threat relay. The simulator's instrumented benchmark subclass only counts sent protocol tags and does not change actions.

### Limitations

Watchers is competitive against some opponents, not dominant: it lost four Empire matches (Empire's mean remaining energy was far higher) and won none; Longstride and every Maze match drew. The costly eyesight and polling work are real tradeoffs. Of 1,153,873 observed movements, 963,903 (83.5%) overflowed the bounded FIFO; workers buy vision to listen but do not consume movement events, and coordinator processing is much slower than event production. Around 31,267 successful sense pops and 15,373 actual message pops do not imply every relay was read or followed. Broadcasts are public and can be spoofed; a genuine sender coordinate can still be stale. This is not an isolated causal ablation of eyesight versus body sizes or brood schedule, and is not a full round robin. No claim of global optimality. Future improvement: better event consumption/coordination protocol and richer competition-focused training, not silent engine filtering or changes to the specified sensing contract.

## Reproduce

From the repository root (Node, no dependencies):

```sh
node tools/migrate-visual-engineers.js  # explicitly regenerate migrated Engineers
node tools/watchers-colony.js           # explicitly regenerate selected variant C
node tools/embed-visual.js              # embed current editable class files
node tools/watchers-benchmark.js --maps=2 --seed=watchers-holdout-v1 --out=/tmp/watchers-replay.json
npm test
```

The editable sources are `colonies/engineers/` and `colonies/watchers/`. Manual edits require only embedding, not regeneration. `training.json` preserves the 27 actual preliminary matches with parameters; `benchmark.json` preserves the selected final entrants and all 72 matches. To retrieve the original six exactly, use `Colonies.stage15Builtins()` with `Config.STAGE15_HISTORICAL`. Stage 16 is a separate patch on the stage-15 tree.
