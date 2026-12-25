# Stage 10 — map presets, construction, and expiring communication

All five playable colonies now run on the current rules, with raw energy and structural tags individually readable. The 24,000-cycle cap applies to every new match. The previous rule profiles, sources, match reports and historical contestants remain intact.

## Configuration

| Map | Mean obstacles (12 seeds) | Mean food tiles | Mean total energy |
|---|---:|---:|---:|
| Rich Cave | 21.44% | 42.41% | 1,052,430 |
| Desert | 2.17% | 6.77% | 25,222 |
| Maze | 47.41% | 18.81% | 253,603 |

Map defaults and generation are specified in the main README. All 36 sampled maps had connected and resource-proximate queens, and all Maze traversable tiles formed one component. Rich Cave retains the old Perlin and resource layout for the same seed; a fraction of its rock becomes sand.

- Build is `build FROM, TO`. Sand (tag 5) can move between distinct adjacent tiles, rock (tag 3) cannot. Fee 100, minimum size 2,200, both configurable. Valid builds are resolved largest-first then youngest-first then ID, before normal intents; failed affordable builds pay the fee. Resource and messages remain on their original tiles.
- Read `DIR-energy` and `DIR-tags` separately; `sense -> rX, rY, rEnergy, rTags` pops the FIFO.
- Ground messages use `mark rV, TTL`, default TTL cap 1,200 and fee 2 + ceil(0.04 × TTL). `read -> rV, rTTL` optionally returns remaining lifetime. Terrain/occupancy tags are not messages and do not expire.
- Spawn coefficients, movement, attack, harvest, deposit, class sizes, memory, instruction counts and previous strategic behavior remain unchanged apart from direct resource thresholds and mark expiry. Scout marks now last 240 cycles (12 energy total). The unused legacy TILE_BASE initialization remains as a timing slot to preserve class instruction count and spawn economics. No built-in uses build yet; a custom program and the test suite can exercise construction.

## Exploratory benchmark

One map per type, same seed prefix, all ten pairs with swapped seats: 20 matches per type, 60 actual matches, no runtime faults. Victory rules remain unchanged. The sample is a smoke test, not evidence of a globally optimal strategy or a reliable generalization to unseen maps.

### Rich Cave

Map seed: `terrain-benchmark-v1-0`. Rock: 718; sand: 158; food tiles: 1743; initial ground energy: 1,046,991; shortest queen path: 54 moves. Decisive: 20/20.

| Rank | Colony | W | D | L | Points |
|---:|---|---:|---:|---:|---:|
| 1 | Empire | 8 | 0 | 0 | 24 |
| 2 | Federation | 6 | 0 | 2 | 18 |
| 3 | Predator Longstride | 4 | 0 | 4 | 12 |
| 4 | Shock Lancers | 2 | 0 | 6 | 6 |
| 5 | Predator Vanguard | 0 | 0 | 8 | 0 |

### Desert

Map seed: `terrain-benchmark-v1-0`. Rock: 26; sand: 47; food tiles: 270; initial ground energy: 24,745; shortest queen path: 59 moves. Decisive: 20/20.

| Rank | Colony | W | D | L | Points |
|---:|---|---:|---:|---:|---:|
| 1 | Empire | 6 | 0 | 2 | 18 |
| 2 | Predator Longstride | 6 | 0 | 2 | 18 |
| 3 | Shock Lancers | 4 | 0 | 4 | 12 |
| 4 | Predator Vanguard | 2 | 0 | 6 | 6 |
| 5 | Federation | 2 | 0 | 6 | 6 |

### Maze

Map seed: `terrain-benchmark-v1-0`. Rock: 1709; sand: 233; food tiles: 761; initial ground energy: 255,668; shortest queen path: 193 moves. Decisive: 20/20.

| Rank | Colony | W | D | L | Points |
|---:|---|---:|---:|---:|---:|
| 1 | Shock Lancers | 8 | 0 | 0 | 24 |
| 2 | Predator Longstride | 4 | 0 | 4 | 12 |
| 3 | Predator Vanguard | 3 | 0 | 5 | 9 |
| 4 | Federation | 3 | 0 | 5 | 9 |
| 5 | Empire | 2 | 0 | 6 | 6 |

Empire dominated this Rich Cave seed; Longstride and Empire tied on points in Desert, with Empire ahead on the existing tie-breaks; Shock Lancers dominated Maze. These patterns motivate separate map-specific strategy tuning, especially on the sparse Desert and maze corridors. No class policy was tuned using this sample.

## Reproduction and files

Run `node tools/terrain-benchmark.js --maps=1` from the repository root. Use `--maps=8 --seed=terrain-holdout-v1 --out=tournament/terrain/holdout.json` for a larger independent run. `benchmark.json` contains the exact class programs, configs, initial map statistics, all 60 match outcomes, per-match action/energy metrics, and standings. `colonies/` holds the 16 current editable class files. Historical tools explicitly select the previous profiles.

## Construction example

A large ant can execute the following minimal policy (illustrative only; it is not a competitive colony):

```asm
.class engineer
.size 2500
.memory 0
start:
    mov 1 -> r7
    mov SAND -> r1
    set-e right-tags, r1 -> r0
    goto clear if r0
    harvest
    goto start if r7
clear:
    build right, bottom
    goto start if r7
```

The destination is validated by the engine. A prudent competitive engineer would check `bottom-tags` and available energy first.
