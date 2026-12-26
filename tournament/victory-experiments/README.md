# Stage 20 — victory types and controlled experiments

**Rule:** Military victory takes precedence when only one colony remains active after an entire cycle commit. Otherwise, at the cap, greater total current ant energy wins a resource victory. Equal energy or simultaneous inactivity draws. Comatose ants are not active; unowned ground energy, cumulative harvest and ant counts do not count toward scoring. No policy, cost, latency, or default geometry was changed.

## Design and scope

The original 252 stage-19 games are rescored exactly; their first 32,000 cycles have also been independently reproduced in the extended experiment (same early end, energy, populations, ground depletion and aggregate metrics). The 924 newly measured games use the two original holdout seeds, both seating orders and the unchanged seven policies. Passive controls use a stationary 16,000-energy queen executing one free mov repeatedly; it does not fight, forage, spawn or spend energy. Small maps are 32×32 with unchanged terrain/resource parameters and normal far placements. Close starts retain the 64×64 terrain, original first start and valid second start at exactly three shortest-path steps. The wall-free control removes all Maze walls while preserving exact original resource tiles and starts; the longer matches retain all standard geometry and run to 128,000 or military termination. These are diagnostic settings only.

## New standard rankings (32,000 cycles)

Points = military wins + resource wins + half draws; ties broken by mean final energy share for this report only. The match itself draws on exact energy equality.

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Shock Lancers | 3 | 49 | 0 | 20 | 52 | 63.9% |
| 2 | Empire | 3 | 38 | 0 | 31 | 41 | 55.9% |
| 3 | Predator Longstride | 1 | 39 | 0 | 32 | 40 | 50.2% |
| 4 | Federation | 1 | 34 | 0 | 37 | 35 | 51.6% |
| 5 | Engineers | 4 | 28 | 0 | 40 | 32 | 46.5% |
| 6 | Predator Vanguard | 2 | 26 | 0 | 44 | 28 | 44.4% |
| 7 | Watchers | 1 | 23 | 0 | 48 | 24 | 37.5% |

### Rich Cave

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Shock Lancers | 1 | 19 | 0 | 4 | 20 | 73.5% |
| 2 | Empire | 2 | 15 | 0 | 7 | 17 | 74.1% |
| 3 | Watchers | 1 | 14 | 0 | 9 | 15 | 50.9% |
| 4 | Federation | 1 | 13 | 0 | 10 | 14 | 52.9% |
| 5 | Predator Longstride | 0 | 10 | 0 | 14 | 10 | 41.1% |
| 6 | Engineers | 0 | 5 | 0 | 19 | 5 | 31.6% |
| 7 | Predator Vanguard | 0 | 3 | 0 | 21 | 3 | 25.9% |

### Desert

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Shock Lancers | 2 | 16 | 0 | 6 | 18 | 63.4% |
| 2 | Predator Longstride | 1 | 14 | 0 | 9 | 15 | 55.1% |
| 3 | Predator Vanguard | 2 | 12 | 0 | 10 | 14 | 56.2% |
| 4 | Federation | 0 | 12 | 0 | 12 | 12 | 53.9% |
| 5 | Engineers | 4 | 8 | 0 | 12 | 12 | 52.4% |
| 6 | Empire | 1 | 9 | 0 | 14 | 10 | 44.4% |
| 7 | Watchers | 0 | 3 | 0 | 21 | 3 | 24.7% |

### Maze

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Engineers | 0 | 15 | 0 | 9 | 15 | 55.5% |
| 2 | Predator Longstride | 0 | 15 | 0 | 9 | 15 | 54.5% |
| 3 | Shock Lancers | 0 | 14 | 0 | 10 | 14 | 54.7% |
| 4 | Empire | 0 | 14 | 0 | 10 | 14 | 49.1% |
| 5 | Predator Vanguard | 0 | 11 | 0 | 13 | 11 | 51.2% |
| 6 | Federation | 0 | 9 | 0 | 15 | 9 | 48.1% |
| 7 | Watchers | 0 | 6 | 0 | 18 | 6 | 36.9% |

## Geometry and duration controls

| Variant / map | Games | Military | Resource | Draw | No enemy contact | Enemy attack games | Mean initial path |
|---|---:|---:|---:|---:|---:|---:|---:|
| standard / overall | 252 | 15 | 237 | 0 | 80 | 172 | 110.7 |
| standard / rich-cave | 84 | 5 | 79 | 0 | 0 | 84 | 49.5 |
| standard / desert | 84 | 10 | 74 | 0 | 0 | 84 | 37.5 |
| standard / maze | 84 | 0 | 84 | 0 | 80 | 4 | 245.0 |
| small / overall | 252 | 91 | 160 | 1 | 3 | 249 | 35.7 |
| small / rich-cave | 84 | 37 | 47 | 0 | 0 | 84 | 25.0 |
| small / desert | 84 | 48 | 35 | 1 | 0 | 84 | 23.0 |
| small / maze | 84 | 6 | 78 | 0 | 3 | 81 | 59.0 |
| close / overall | 252 | 172 | 80 | 0 | 0 | 252 | 3.0 |
| close / rich-cave | 84 | 70 | 14 | 0 | 0 | 84 | 3.0 |
| close / desert | 84 | 36 | 48 | 0 | 0 | 84 | 3.0 |
| close / maze | 84 | 66 | 18 | 0 | 0 | 84 | 3.0 |
| open-maze / overall | 84 | 15 | 69 | 0 | 0 | 84 | 29.5 |
| open-maze / maze | 84 | 15 | 69 | 0 | 0 | 84 | 29.5 |
| extended / overall | 252 | 36 | 216 | 0 | 76 | 176 | 110.7 |
| extended / rich-cave | 84 | 26 | 58 | 0 | 0 | 84 | 49.5 |
| extended / desert | 84 | 10 | 74 | 0 | 0 | 84 | 37.5 |
| extended / maze | 84 | 0 | 84 | 0 | 76 | 8 | 245.0 |

Contact is an active observer’s adjacent enemy tag (including possibly comatose bodies), not long-range sightings. Enemy attack counts refer to resolved attack intents targeting an enemy, not every attempted opcode. The sum of stolen energy counts repeated transfers, not unique resources. Military wins are elimination wins even if an opponent exhausted itself: zero-theft military wins below are cases where the victor never stole any enemy energy.

| Variant | Military without victor theft | Mirror pairs with same winner | Mean ground depletion | Mean final colony energy (both) | Mean active population (both) |
|---|---:|---:|---:|---:|---:|
| standard | 0 | 81/126 | 71.3% | 23,591 | 42.0 |
| small | 0 | 67/126 | 96.6% | 8,744 | 12.7 |
| close | 0 | 72/126 | 34.1% | 19,253 | 22.5 |
| open-maze | 0 | 20/42 | 95.8% | 6,188 | 15.5 |
| extended | 0 | 79/126 | 80.2% | 4,862 | 35.4 |

### Matched outcome changes

| Variant | Matched games | Baseline military | Experimental military | Different winner from standard |
|---|---:|---:|---:|---:|
| small | 252 | 15 | 91 | 121 |
| close | 252 | 15 | 172 | 113 |
| open-maze | 84 | 0 | 15 | 34 |
| extended | 252 | 15 | 36 | 76 |

## Passive opponent controls

| Map | Games | Engine military | Engine resource | Passive military | Passive resource | Draw | No contact |
|---|---:|---:|---:|---:|---:|---:|---:|
| overall | 84 | 49 | 6 | 0 | 29 | 0 | 34 |
| rich-cave | 28 | 24 | 4 | 0 | 0 | 0 | 4 |
| desert | 28 | 25 | 0 | 0 | 3 | 0 | 2 |
| maze | 28 | 0 | 2 | 0 | 26 | 0 | 28 |

| Colony | Rich Cave military / 4 | Desert military / 4 | Maze military / 4 | All wins / 12 |
|---|---:|---:|---:|---:|
| Predator Longstride | 2 | 4 | 0 | 8 |
| Shock Lancers | 3 | 4 | 0 | 10 |
| Predator Vanguard | 4 | 3 | 0 | 7 |
| Federation | 4 | 4 | 0 | 8 |
| Empire | 4 | 4 | 0 | 8 |
| Engineers | 4 | 2 | 0 | 6 |
| Watchers | 3 | 4 | 0 | 8 |

## Extended trajectory: the originally drawn matches

All rows refer to the same originally drawn cohort; outcomes that have terminated are carried forward as absorbing final states for descriptive statistics, not simulated further. Leader retention compares the actual current energy leader with the 32k leader.

| Cycle | Games | Military terminations since 32k | Median leading energy share | At least 75% share | Mean remaining combined energy | Same energy leader as 32k |
|---:|---:|---:|---:|---:|---:|---:|
| 32,000 | 237 | 0 | 69.7% | 91 | 22,936 | 237 |
| 64,000 | 237 | 12 | 76.0% | 121 | 6,103 | 167 |
| 96,000 | 237 | 20 | 75.5% | 120 | 3,543 | 162 |
| 128,000 | 237 | 21 | 74.2% | 114 | 3,021 | 161 |

## Rankings by experiment

Controls are not new default settings. All tables use both seeds/seats.

### small

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Predator Vanguard | 13 | 31 | 1 | 27 | 44.5 | 54.6% |
| 2 | Predator Longstride | 17 | 26 | 0 | 29 | 43 | 57.0% |
| 3 | Federation | 13 | 26 | 0 | 33 | 39 | 51.3% |
| 4 | Shock Lancers | 16 | 20 | 1 | 35 | 36.5 | 55.6% |
| 5 | Engineers | 7 | 24 | 0 | 41 | 31 | 42.9% |
| 6 | Watchers | 9 | 22 | 0 | 41 | 31 | 42.1% |
| 7 | Empire | 16 | 11 | 0 | 45 | 27 | 46.6% |

### close

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Federation | 28 | 11 | 0 | 33 | 39 | 53.3% |
| 2 | Predator Longstride | 27 | 12 | 0 | 33 | 39 | 51.5% |
| 3 | Empire | 30 | 7 | 0 | 35 | 37 | 56.6% |
| 4 | Shock Lancers | 24 | 13 | 0 | 35 | 37 | 51.6% |
| 5 | Engineers | 23 | 13 | 0 | 36 | 36 | 49.0% |
| 6 | Predator Vanguard | 18 | 15 | 0 | 39 | 33 | 45.8% |
| 7 | Watchers | 22 | 9 | 0 | 41 | 31 | 42.2% |

### open-maze

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Shock Lancers | 4 | 14 | 0 | 6 | 18 | 67.3% |
| 2 | Predator Longstride | 2 | 12 | 0 | 10 | 14 | 52.3% |
| 3 | Federation | 2 | 11 | 0 | 11 | 13 | 53.9% |
| 4 | Empire | 3 | 9 | 0 | 12 | 12 | 53.1% |
| 5 | Predator Vanguard | 1 | 10 | 0 | 13 | 11 | 50.2% |
| 6 | Engineers | 2 | 8 | 0 | 14 | 10 | 44.7% |
| 7 | Watchers | 1 | 5 | 0 | 18 | 6 | 28.5% |

### extended

| Rank | Colony | Military | Resource | Draw | Loss | Points | Mean energy share |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Federation | 3 | 48 | 0 | 21 | 51 | 61.9% |
| 2 | Shock Lancers | 10 | 37 | 0 | 25 | 47 | 63.4% |
| 3 | Predator Longstride | 6 | 35 | 0 | 31 | 41 | 54.9% |
| 4 | Empire | 5 | 35 | 0 | 32 | 40 | 53.2% |
| 5 | Predator Vanguard | 4 | 31 | 0 | 37 | 35 | 50.6% |
| 6 | Engineers | 5 | 23 | 0 | 44 | 28 | 40.9% |
| 7 | Watchers | 3 | 7 | 0 | 62 | 10 | 25.0% |

## Conclusions

- **The old draw rate hid inequality.** The resource rule resolves all 252 archived games, while those games contain just 15 military victories. Shock Lancers lead the standard tournament with 52 points out of 72; 81 of 126 mirrored pairs have the same winner. The seeds are fixed, so this does not demonstrate universal dominance.
- **Maze has a severe encounter bottleneck.** 80 of 84 standard Maze games have no adjacent enemy contact. Even at 128k, 76 have no contact. The passive queen is never contacted in 28 of 28 Maze trials. The standard initial walkable path averages 245 tiles; at close spawns 66 Maze games yield military victories; wall removal yields 15.
- **Longer time is much less effective than more opportunities for contact.** The 128k cap yields 36 military wins versus 15 standard, while 32×32 yields 91 and three-step starts yield 172. Extra cycles still change 76 resource/military winners, so energy leadership at 32k is not a permanent ranking.
- **The game is not uniformly balanced and combat is not intrinsically ineffective.** In close trials every game sees enemy contact; the passive queen is eliminated in 49 games. The geometry controls indicate an encounter-rate/search problem, while some games sustain combat without a knockout. I recommend testing an upper bound on the initial shortest-path distance (rather than automatically adopting three-step starts, which may overemphasize immediate queen combat), then retuning acquisition/retention and pursuit under the new score. The controls do not change default geometry.

## Reproduce and interpret

Run `node tools/victory-experiments.js --jobs=8`, then `node tools/victory-report.js` and `npm test`. Raw JSONL includes result type, initial paths, positions, initial ground energy, final counters, team energies, instruction fees, enemy contacts and attacks, and 8k checkpoints. Every checkpoint reconciles energy and fees. This is a controlled comparison over two fixed seeds, not a confidence interval over the space of maps. Smaller maps simultaneously change total resources, geometry and start separation. Close starts change the second site’s resource neighborhood; wall removal changes navigability, not resource tiles or initial positions. Resource victory rewards stored energy at the cap, which may incentivize hoarding rather than activity; retuning against it was not part of this experiment.
