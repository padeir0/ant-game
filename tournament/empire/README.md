# Empire — memory-enabled specialization

**Colony ID:** `empire`. Starting class: `queen`. This is the actual
playable colony and tournament policy, not a proposal. No changes were made
to the engine, VM, terrain, combat, or regular victory condition.

## 1. Economics and architecture

The memory coefficient drops from 0.3 to **0.03** (90% cheaper; the original
coefficient was 0.6). Current exact spawn cost:

```text
E = ceil(36 + size + 0.03*memory² + 0.005*instructions²)
```

A 32-cell array therefore adds 30.72 energy rather than 307.2 before rounding
the total. A 128-cell array adds 491.52 rather than 4,915.2; large memories
still become progressively expensive. The body term remains one unit per
unit of birth energy, so reproduction cannot create energy from nothing.
The 64×64 world, 256-ant cap, 6,000-cycle default limit and all other
economics remain unchanged. Config.SPECIALIZATION freezes the stage 07
profile, and Config.HISTORICAL freezes the older tournament profile.
None of the four previous built-in colonies allocates private memory, so
their exact programs and costs are unchanged, including queen hatch thresholds.

| Class | Capacity | Cells | Instructions | Cost (new) | Cost at 0.3 |
|---|---:|---:|---:|---:|---:|
| Queen | 8,000 | 16 | 156 | 8,166 | 8,235 |
| Governor | 3,900 | 17 | 164 | 4,080 | 4,158 |
| Worker | 1,150 | 20 | 123 | 1,274 | 1,382 |
| Scout | 700 | 32 | 72 | 793 | 1,070 |
| Legionary | 2,400 | 15 | 183 | 2,611 | 2,671 |

The starting queen is supplied by the engine, not hatched. Governors are
Empire's version of Federation's sub-queens. Empire preserves the
decentralized brood, food-mark protocol, sharing and energy-caching combat
from Federation, combines them with Longstride's moderate worker size and
harvest cadence, and uses Lancer-like heavy fighters plus Vanguard-style
limited local scanning. The new policy is deliberately authored, not an
automatically optimized set of parameters.

```text
queen ──> governor ──> scout / worker / legionary
   └─────────────────> scout / worker / legionary

scout: local mark ──> worker: local trail + energy donation
legionary: attack + local cache of surplus energy
all five: private history and persistent exploration bearing
```

It uses no global memory, colony census, cross-ant memory access, new
instructions, or privileged engine logic. Each ant still executes only one
instruction per global cycle. The same-direction name used as a read operand
is a neighborhood observation, not the numeric direction code used in an
action. Ground tile information is `8*ground_energy + kind` with kinds
0 empty, 1 friendly, 2 enemy, 3 obstacle and 4 outside (the last two have
no ground energy). The observation describes the tile, not the occupant's
energy. A read-only `here` value >1 indicates remaining ground energy.

## 2. Private exploration memory

This is a finite, direct-mapped cache of exact positions where random
exploration was initiated, not a complete map, distance field or infinite
set of all visited tiles. Each ant sees only its own `position` and local
observations. The history sizes are chosen as small primes.

| Class | History entries H | Other cells |
|---|---:|---|
| Queen | 13 | 13 heading; 14 brood cursor; 15 alert |
| Governor | 13 | 13 heading; 14 cursor; 15 alert; 16 dispersed flag |
| Worker | 19 | 19 heading |
| Scout | 31 | 31 heading |
| Legionary | 13 | 13 heading; 14 last enemy bearing |

In every case memory addresses 0 through H−1 store history keys. Zero is the
empty sentinel. The local coordinate encoding `k = 1 + x + 128*y` is
unique over all allowed game dimensions (up to 96×96). The bucket is
`k % H`. The stored key is compared for equality, so a hash collision
cannot masquerade as a visit to a different tile; it can evict an old key.
The heading cell stores a direction code +1, so zero denotes unset. Movement
directions are 0 NW, 1 N, 2 NE, 3 W, 4 HERE, 5 E, 6 SW, 7 S, 8 SE.

### Shared fallback policy

```text
memory_navigate():
    (x, y) = current_position()
    key = 1 + x + 128*y
    bucket = key % H
    seen = memory[bucket] == key
    memory[bucket] = key

    if seen:
        bearing = random_non_here_direction()
        save bearing + 1 to memory[H]
    else:
        if class == worker and valid local food mark and random(3) == 0:
            bearing = decoded mark (not HERE)
            save bearing + 1 to memory[H]
        else if class == legionary and memory[H+1] != 0:
            bearing = memory[H+1] - 1
            memory[H+1] = 0
            save bearing + 1 to memory[H]
        else if memory[H] != 0:
            bearing = memory[H] - 1
        else:
            bearing = random_non_here_direction()
            save bearing + 1 to memory[H]

    return bearing
```

`rand(8)` generates 0..7; add one to values >=4 to skip HERE.
The chosen bearing controls a multi-step movement burst. Making progress
to new origins reinforces straight-line exploration; returning to a stored
origin or failing to leave a blocked origin causes a fresh random draw
(which can coincidentally select the previous direction). Revisits bypass
the worker's stale mark and the legionary's last threat suggestion. These
decisions depend on the private history, not merely the currently visible
tiles. Direct local food search still has priority and does not update
the origin cache. Every memory access, calculation and branch consumes a
normal instruction cycle and fee. If a collision evicts a previous key,
that location will later be treated as new.

## 3. Reproductive policy

The queen and governors consume local energy to hatch a mixture of the
three mobile roles. They preserve the regular brood cursor and a threat flag
in memory, even if they recover from coma. Their memory-driven emergency
response attempts a legionary when a previously detected threat is pending
and energy permits. They share one tile search across child classes
instead of duplicating the tile search per spawn branch.

| | Queen | Governor |
|---|---|---|
| Soft reserve | 2,900 | 1,050 |
| Brood rotation | governor, scout, worker, legionary, worker, scout | scout, worker, legionary, worker, scout |
| Threat scan | NW, N | SE, E |
| Spawn preferences | NE, E, SE, S | SW, S, E, NE |
| Food scan | NW, N, W, SW | SE, E, NE, NW |
| Minimum candidate ground food | >30 | >30 |
| Random burst | 3 moves | 3 moves |

Thresholds are total hatch cost + reserve (before the subsequent
instruction fees):

| Child | Queen | Governor |
|---|---:|---:|
| Governor | 6,980 | — |
| Scout | 3,693 | 1,843 |
| Worker | 4,174 | 2,324 |
| Legionary | 5,511 | 3,661 |

The governor only performs its four-step dispersal sequence with intervening
harvests on its first execution; its flag is set before dispersal. After
coma it restarts the code but the flag prevents a repeat dispersal.
Governors cannot hatch governors.

```text
repeat:
    harvest twice
    if an enemy found in ordered threat scan:
        alert = 1
        attack that direction once
        restart loop

    E = own energy snapshot
    if E below cheapest child threshold:
        go to forage
    d = first unoccupied traversable tile in preferred birth order
    if no d:
        go directly to move_now

    if alert != 0 and E >= legionary threshold:
        attempt spawn legionary at d
        clear alert
        go to forage without advancing cursor

    child = rotation[memory[cursor]]
    if child == governor and E below governor threshold:
        child = scout
    if E below chosen child threshold:
        go to forage
    attempt spawn child at d
    memory[cursor] = (memory[cursor] + 1) % rotation.length

forage:
    if current tile still contains food:
        restart loop
move_now:
    first try an empty adjacent food tile with >30 energy in order
    else use memory_navigate() and a three-step same-bearing burst,
         harvesting between moves and returning early if ground food remains
    restart loop
```

As in Federation, `spawn` has no success flag. The normal cursor advances
after issuing a spawn even if a contest makes it fail; the emergency alert
also clears after issuing an attempted legionary spawn. The reserve is a
soft threshold, not a guaranteed post-birth minimum; the energy reading,
checks and actions take separate cycles. The alert is a single pending
event flag, not an ever-growing threat count or centralized deployment
command.

## 4. The other three classes

### Scout: cheap exploration and food marks

The scout repeatedly harvests twice, checks food in NW, NE, SE, SW order,
and on the first unoccupied tile with >20 energy writes `100+direction`
on its departure tile, then moves toward the candidate. Otherwise it uses
the 31-bucket history to choose a bearing and attempts five consecutive
moves with harvesting between. The burst does not stop early on food.
The scout is unarmed. Its signals are local and intentionally compatible
with Federation's 100–108 marks. They are unowned, unexpired and may be
overwritten or stale; this is why workers only consult them at unseen
exploration origins.

### Worker: harvest/share, fight opportunistically, learn a bearing

- Size 1,150, fill threshold 989 (86%); three harvest instructions per
  loop. Harvest limit is 345 per action before available energy/capacity.
- Scan N then NE for enemies. Attack once and restart if found.
- If energy >=989, try to donate 120 energy to the first friendly N or NE
  neighbor, then re-read own energy. That neighbor may be comatose; there
  is no direct knowledge of its energy or class.
- If energy <989 and ground food remains, stay and harvest. Otherwise
  search N, NE, E, SE in that order for empty ground with >20 food.
- On fallback, hash the current origin, ignore marks if revisited, or
  consult a valid 100..108 mark with probability 1/3 if unseen. The
  mark's direction is rounded down after subtracting 100; HERE is rejected.
  Remember the chosen bearing and use a four-move burst, harvesting between
  moves and stopping early if the current tile still holds food.

Unlike Federation's worker, a marked heading can persist beyond one
movement; that creates both useful continuity and a risk of following
an outdated suggestion. An obstacle/revisit causes rerolling on fallback.

### Legionary: aggressive patrol, remembered threat, ground cache

- Size 2,400; attack limit 1,560. Scan S, SW, W, NW, N for threats before
  harvesting. On detecting a target, save its direction+1 in memory[14].
- If energy >=1,728, deposit 850 beneath itself to create storage space
  for stolen energy. Re-check the enemy, attack, re-check, attack again,
  then return to the patrol loop. It can remove a zero-energy opponent on
  a second attack; it may be unable to steal if already full.
- If no enemy was detected, harvest three times. Stay if energy <1,896
  (79%) and ground food remains; otherwise look for empty food tiles
  with >20 energy in S, SW, W order.
- In fallback, the navigation memory can consume the saved enemy bearing
  once, making it the persistent exploration heading, before normal
  history-based roaming. It may use the mark only as a bearing; it does
  not identify or track a particular enemy. It clears the extra threat
  cell when consumed. The three-move burst harvests between moves and
  stops early when there is food.

The caching tactic is inherited from Federation, not an invented combat
rule. For example, a 2,300-energy legionary has only 100 energy of capacity
available to steal; depositing 850 first opens approximately 950, less
fees. The cache can be harvested by allies or opponents. The threat memory
may be stale and is not a command to guard a queen.

### Shared semantics and limitations

All ants have zero-initialized private numeric memory at birth. No class
uses `sense`, `send`, or `recv`; the scout's spatial marks are the only
explicit information sharing. Workers also donate energy locally.
The simulator evaluates an instruction against the cycle-start snapshot,
then commits transactions with size/age priority. Scans and tests can
therefore become stale before the action. Neither friendly identity nor
enemy identity is locked by a previous test. A donation into an emptied
tile becomes ground energy. Coma resets instruction pointers, but the VM
preserves registers and private memory; Empire explicitly restores constants
and loads persistent state when needed. An enemy only loses when all its ants
are inactive; energy lead alone is not a win.

## 5. Tournament results

All tests ran the existing production simulator, the same current
configuration for every colony, same initial queen energy, mirrored seats
on shared seeds. The four opponents are exact built-ins of stage 07.
Their memory cell counts are zero, so the changed memory coefficient does
not alter their economics or policies.

Pilot: 8 games (one separate seed per opponent; mirrored seats). All draws,
mean final energy advantage +39,585.88; pilot advantage against Federation
alone −6,160. No parameter changes were made after the pilot.

### Holdout benchmark: 6,000 cycles

Four fresh deterministic maps per opponent, mirrored seats, 32 games:

| Opponent | Empire W–D–L | Mean final energy differential |
|---|---:|---:|
| Predator Longstride | 0–8–0 | +30,859.25 |
| Shock Lancers | 0–8–0 | +13,456.00 |
| Predator Vanguard | 0–8–0 | +39,807.63 |
| Federation | 0–8–0 | +17,707.13 |
| **All** | **0–32–0** | **+25,457.50** |

Mean active population at finish: 43.03; time-averaged energy differential
+13,473.70. All 32 games hit the cycle cap: the energy advantage does not
entitle Empire to a championship win at default settings.

### Extended diagnostic: 24,000 cycles

Using the first two benchmark maps, both seats, with no changed rules except
the cycle cap (not an independent holdout):

| Opponent | Empire W–D–L | Mean final energy differential |
|---|---:|---:|
| Predator Longstride | 4–0–0 | +34,630.50 |
| Shock Lancers | 3–1–0 | +14,820.25 |
| Predator Vanguard | 4–0–0 | +43,789.75 |
| Federation | 2–2–0 | +10,757.50 |
| **All** | **13–3–0** | **+25,999.50** |

All 13 decisive outcomes arose from the real all-inactive-opponent victory
condition. The default remains 6,000 cycles.

### Memory use observed during the holdout

Each memory counter is aggregated over all 32 games for Empire's class.
Memory operations are counted when the VM instruction has enough energy
and its address is in bounds; the runner also fails if any VM fault occurs.
"Revisits" are exact matches of currently stored history keys, not every
visit to a location over the lifetime. Peak used cells are sampled every
250 cycles and at the finish, per individual ant, then maximized.

| Class | Loads | Stores | History writes | Revisits | Peak nonzero cells |
|---|---:|---:|---:|---:|---:|
| Queen | 7,067 | 3,617 | 1,841 | 666 | 16 |
| Governor | 7,283 | 3,812 | 1,935 | 829 | 17 |
| Worker | 30,988 | 35,074 | 21,841 | 11,912 | 20 |
| Scout | 20,904 | 20,269 | 13,490 | 6,056 | 27 |
| Legionary | 27,363 | 22,902 | 14,159 | 7,435 | 15 |
| **Total** | **93,605** | **85,674** | **53,266** | **26,898** | — |

108 alert writes, 18 emergency alert clears, 1,935 regular brood cursor
writes, 552 enemy-bearing writes and 222 bearing consumes. There were 36
governor births, 799 scouts, 676 workers and 351 legionaries. Governors
produced 846 births; primary queens 1,016 (including governors).
Scouts placed 153,512 marks and legionaries killed 176 enemy ants. The
memory functions are exercised in actual games, and a targeted test
demonstrates different actions from identical current observations
with different stored origin histories. A separate targeted test shows
the remembered alarm changes the reproductive choice.

### Controlled navigation ablation

To test whether navigation memory is useful rather than decorative, a
cost-matched diagnostic disables the history-dependent revisit and
heading-reuse decisions using two same-cost instructions in each
class's navigation fragment. Memory allocations and instruction counts,
body sizes, hatch thresholds, memory bookkeeping, worker mark handling,
legionary threat bearing, brood cursor and emergency flags remain.
The variant still reads/writes memory, but its navigation chooses a
fresh random bearing in the absence of a valid mark or threat instead
of acting upon origin history and remembered heading.

Four extended games against Federation used exactly the same seeds,
seats and 24,000-cycle configuration as the original Empire's Federation
subset:

| Variant | W–D–L | Mean final energy differential |
|---|---:|---:|
| Empire | 2–2–0 | +10,757.50 |
| Navigation ablated | 2–2–0 | +4,257.50 |
| Difference | No W–D–L improvement | **+6,500.00** |

The result supports retaining learned navigation in this small sample,
but it does not establish a statistically reliable performance advantage,
nor isolate the contributions of threat memory or the many policy and
body-size changes relative to Federation. Some individual games favor
the ablated policy. This is a cost-matched behavioral ablation, not a
cost-free "memoryless colony" comparison. Branch path lengths can change;
the exact code length and birth costs do not.

## 6. Files and reproduction

- [colony/](colony/): five exact source files for import into the editor.
- [challenger.json](challenger.json): public built-in definition, including
  class programs and metadata. [costs.json](costs.json): exact compiled costs.
- [pilot.json](pilot.json), [benchmark.json](benchmark.json),
  [extended.json](extended.json), [ablation.json](ablation.json): 60 recorded
  games with tested sources, configurations, mirrored schedules, actual
  outcomes, role totals, memory counters and per-1,000-cycle snapshots.
- [tools/empire-colony.js](../../tools/empire-colony.js): deterministic source
  generator. [tools/empire-tournament.js](../../tools/empire-tournament.js):
  observational runner and navigation ablation.

From repo root, using Node.js:

```sh
node tools/embed-empire.js
node tools/empire-tournament.js pilot 6
node tools/empire-tournament.js benchmark 8
node tools/empire-tournament.js extended 6
node tools/empire-tournament.js ablation 4
npm test
```

All 57 automated tests passed (49 baseline, eight new), including exact
engine replay, actual navigation branching, alarm-dependent reproduction,
cost conservation, archived data, and simulated DOM selection. Real
graphical browser rendering remains unverified: the local Chromium wrapper
has no installed executable. Empire is fifth in the picker, not a
replacement for a previous champion. No parameter optimization to a local
maximum or global rank re-evaluation has been performed.
