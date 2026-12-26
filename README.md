# Ant Game

A dependency-free, client-side programming game. Write tiny assembly programs for ants, select two competing colonies, and observe their distributed behavior on a procedurally generated grid.

## Play

Extract the archive and open **index.html** in a modern browser. No build step, server, account, network, or runtime installation is required. If you prefer static HTTP hosting, run `python3 -m http.server 8000` inside the project and open `http://localhost:8000`.

The first three of seven built-in colonies descend from the cost-recalibrated tuned pilot versions of Predator Longstride (S4-01), Shock Lancers (S4-07), and Predator Vanguard (S4-02). They descend from four guided generations, then an automatic 38-parameter optimization pilot. The pilot is budget-exhausted, not a verified local maximum. The six pre-Watchers policies were retuned for the stage-15 free-computation economy using paired solo-resource benchmarks; the pre-tuning versions remain available to archival tools. See [stage-15 solo tuning](tournament/solo-free/README.md) and [stage-14 archive](tournament/solo/README.md). The fourth colony, **Federation**, has five classes (queen, worker, scout, defender, sub-queen). The fifth colony, **Empire**, uses private exploration memory, persistent reproduction and threat-responsive behavior. The sixth, **Engineers**, adds a Builder that clears sand from travel lanes and creates local defensive walls, with prioritized worker-to-brood/builder refueling. The seventh, **Watchers**, uses long-range coordinators to relay resource locations and enemy sightings to nearby foragers. Engineers have migrated their local aid requests to visual broadcasts. See [Watchers strategy and matches](tournament/watchers/README.md) and [archived Engineers strategy](tournament/engineers/README.md). See [Empire strategy and results](tournament/empire/README.md). See [specialization report](tournament/specialization/README.md) for its strategy and 156 matches against the champions. See [final release report](FINAL-REPORT.md), [champion strategies](tournament/selection/champions.md), and [optimization report](tournament/optimization/README.md). All 96 original and new contestants are archived, with individual editable class files under `tournament/selection/contestants/`. Start the match, pause, step a global instruction cycle, adjust playback speed, or restart. Choose a map preset and a world seed to reproduce the arena; restart to apply changes. Green dots represent ground energy, gray squares are immovable rock, ochre squares are movable sand, colored dots are ants (larger bodies appear larger and brighter, independent of class), and hollow dots are comatose ants. Matches default to 32,000 cycles. See [the extended round robin](tournament/cycle-32000/README.md) for the unchanged stage-18 roster at the longer limit.

The desktop workspace opens into a 58% left-side editor and a fixed right-hand simulation preview. Use the < button to collapse the editor and the > button to reopen it and restore the active tab. **Match** configures colonies, terrain and playback speed; **Colony** manages definitions; **Code** edits source with line numbers and syntax highlighting; **Debug** inspects an ant; **Stats** displays full match metrics and the cumulative actual opcode fees paid by each colony, including failed or partially affordable attempts and duration-priced marks. The fee table includes zero-cost instructions and excludes energy transfers and additional spawn costs; additional spawn overhead (excluding child energy) is shown separately. The top bar keeps Start/Pause, Step and Restart available regardless of tab.

### Map camera and ant debugging

Drag the map to pan, use the scroll wheel to zoom around the cursor, or use + / − and **Fit** in the camera toolbar. The camera preserves square tiles and supports 50–1600% of the fitted scale. The focused canvas also accepts arrow keys, + / − and Home.

Click an occupied tile to pause and inspect its ant. **Step** advances one global cycle, not just the selected ant. The debugger shows the actual running class source (read-only), the next source line, the last attempted instruction, position, energy, instruction pointer, registers, private memory, observations and message queues. Changed numeric state is marked with an asterisk. Selection follows the same stable ant ID across movement; comatose ants wait for revival, and removed ants display their last pre-cycle state. **Center ant** focuses the camera on the selected ant. A restart clears inspection and fits the new world. While an ant is inspected, pending source edits do not implicitly restart a cycle-zero match; use Restart to apply them.

### Edit a colony

1. Open **Colony** or **Code** and choose the colony to edit using **Editing side**.
2. Duplicate a built-in colony to obtain editable files, or create a new one.
3. Choose the initial queen in **Colony**, then add, rename, or delete class files in **Code**.
4. Write code, press **Validate**, then restart the match to use the edited code.

The editor can be hidden without stopping the simulation or changing source. Source changes never silently change programs in the running simulation. Custom colonies are saved in browser-local storage when supported. Built-ins are read-only; duplicate them to edit.

### Configure

**Settings** exposes the JSON configuration used for instruction fees, resizing, Perlin noise, starting placements, energy transfer factors, sensing/inbox limits, spawn costs, and match limits. Apply changes and restart. Defaults are centralized in `src/config.js`. The default Rich Cave terrain is 64×64, with richer energy deposits (120–1400), obstacle threshold 0.18, faster energy-stealing attacks (0.65 × size), harvest limit 0.30 × size, and movement fee 10. All seven built-in queens now have size and initial/max energy 16,000; custom classes still start at their declared body size. Current spawn overhead coefficients are memory 0.03 and code 0.005 (stage 07 was 0.3 and 0.005; older tournaments used 0.6 and 0.018); alpha remains 1 and the spawn attempt fee is 50. In new matches, `mov`, `add`, `sub`, `mul`, `div`, `mod`, `floor`, `ceil`, `abs`, `sqrt`, `sin`, `cos`, `atan2`, all six comparisons (`set-g`, `set-l`, `set-ge`, `set-le`, `set-e`, `set-ne`), `goto`, `rand`, `position`, and `energy`, as well as `load`, `store`, and the five vector operations and three navigation primitives, cost 0 energy by default. Action base fees are move 10, harvest/deposit 5, attack 15, spawn 50, build 30, sense/send/recv/mark 1; read stays 1. Duration-priced marks and spawn overhead still apply. All opcode fees can be configured to nonnegative integers. One instruction per active ant per cycle and the coma rule remain unchanged. Archived terrain/Engineers benchmarks use `Config.withHistoricalMap(type)` (the original paid computation and 12%-sand Maze); stage-14 solo results use `Config.SOLO_HISTORICAL`; stage-15 results use `Config.STAGE15_HISTORICAL` and `Colonies.stage15Builtins()`. Stage-16 results use `Config.STAGE16_HISTORICAL` and `Colonies.stage16Builtins()`. The default modern profile retains `spawn.eyesightCoeff: 20` and replaces global `sensing.radius` with `sensing.maxRange: 8`. Full archive profiles retain their old VM and sensory contracts. Stage-17 results use `Config.STAGE17_HISTORICAL` and `Colonies.stage17Builtins()`. The stage-18 archive retains the 24,000-cycle profile in `Config.STAGE18_HISTORICAL`; the stage-19 default changes only the cycle cap. Historical results are not indicative of the new fee schedule. See the [stage-17 economy diagnostic](tournament/economy/README.md) for a small paired comparison; stage 17 mechanically migrated the policies. Stage 18 retunes all seven policies under those same fees in a solo-first and versus-second search; see the [competitive benchmark](tournament/competitive/README.md). Energy prices do not change instruction latency.

## The VM

Each ant has 8 writable registers (`r0`…`r7`), 18 read-only neighborhood registers (two per tile), class-sized private numeric memory, a program counter, a sensing FIFO and an inbox FIFO. Registers and memory are JavaScript Numbers (binary64). There is no arbitrary JS evaluation or global shared state.

```asm
.class scout
.size 250
.memory 4

.const LIMIT 100
.const ONE 1
.enum SEEK, RETURN, DEFEND

start:
    mov ONE -> r7
    energy -> r0
    mov LIMIT -> r1
    set-l r0, r1 -> r2
    goto refuel if r2
    mov 9 -> r0
    rand r0 -> r1
    move r1
    goto start if r7
refuel:
    harvest
    goto start if r7
```

A class file requires `.class`, `.size`, and `.memory`. Optional `.eyesight N` specifies the class-specific Chebyshev radius, an integer from 0 to `sensing.maxRange` (default 8); omitted means blind (0). A `.const` defines a number; a comma-separated `.enum` assigns 0, 1, 2, … within that declaration. Constants are class-local. Both `; comment` and `# comment` are accepted. Labels introduce destinations for `goto LABEL if rA`. A nonzero condition takes the branch; falling through the end wraps to the first instruction. Names of classes, labels, and constants are case-sensitive. Opcode and register names are case-insensitive.

### Instructions

| Instruction | Behavior |
|---|---|
| `mov VALUE -> rD` | Copy a literal, constant, or source register. |
| `load [rA] -> rD`, `store rV -> [rA]` | Address private memory by integer register value. |
| `add/sub/mul/div/mod rA, rB -> rD` | Numeric arithmetic; division is floating-point. |
| `floor/ceil/abs/sqrt/sin/cos rA -> rD` | Scalar math; angles in radians. |
| `atan2 rY, rX -> rD` | Vector angle in radians. |
| `dist rX1, rY1, rX2, rY2 -> rD` | Euclidean distance between two points. |
| `scale rX, rY, rVal -> rDX, rDY` | Scalar multiplication of a 2D vector. |
| `inner rX1, rY1, rX2, rY2 -> rD` | Euclidean dot product. |
| `vecSum rX1, rY1, rX2, rY2 -> rDX, rDY` | Componentwise vector addition. |
| `colinear rX1, rY1, rX2, rY2, rTol -> rD` | Write 1 if the absolute determinant is at most the nonnegative tolerance, else 0. |
| `dirTo rX1, rY1, rX2, rY2 -> rDir` | Select the existing 3×3 direction from the first point toward the second (HERE for equal points). |
| `vecSub rX1, rY1, rX2, rY2 -> rDX, rDY` | Componentwise first vector minus second. |
| `clamp rV, rMin, rMax -> rD` | Bound a scalar to the inclusive interval; fault if minimum exceeds maximum. |
| `set-g/set-l/set-ge/set-le/set-e/set-ne rA, rB -> rD` | Write 0 or 1. |
| `goto LABEL if rA` | Conditional branch. |
| `energy -> rD`, `position -> rX, rY` | Beginning-of-cycle state. |
| `sense -> rX, rY, rTag` | Pop a successful movement sighting; empty returns (-1, -1, OUTSIDE). |
| `send tag`, `recv -> rX, rY, rTag` | Broadcast a finite numeric payload; receive sender coordinates and payload. Empty returns (-1, -1, EMPTY). |
| `mark rV, TTL`, `read -> rD`, `read -> rD, rTTL` | Write/read an expiring numeric ground message; optional remaining lifetime. EMPTY clears a mark. |
| `build FROM, TO` | Move a sand obstacle from one adjacent tile to another; both directions must be distinct and not HERE. |
| `move dir` | Attempt a neighboring move; HERE is a paid no-op. |
| `harvest` | Refill energy from the ground beneath the ant. |
| `deposit dir, rV` | Transfer energy to the target tile or ant; HERE deposits on ground. |
| `attack dir` | Steal energy; attacking a zero-energy ant kills it. |
| `spawn CLASS, dir` | Spawn another class of the same colony, on an empty adjacent tile. |
| `rand rA -> rD` | Seeded random integer in [0, rA). Bound must be a positive safe integer. |

`rD` is writable r0–r7. Inputs such as `rA` can also be neighborhood registers. Nonfinite results and invalid integer addresses/energy quantities are runtime faults. Comparisons take exactly two source registers and one writable destination. Vector instructions execute in one cycle, read all inputs from the beginning-of-cycle snapshot, and require distinct writable outputs; input/output aliasing is legal. Invalid tolerance or nonfinite numerical results fault without partial writes. Colinearity is an absolute determinant test, not an angular test; opposite and zero vectors are colinear. The tolerance is inclusive, has units of squared vector components, and is not scale-invariant. Each newly introduced opcode is unavailable in historical profiles predating it. Both vector and navigation operations remain single-cycle.

Direction codes (append `-energy` or `-tags` for read-only observation registers):

| 0 top-left | 1 top | 2 top-right |
|---|---|---|
| 3 left | 4 here | 5 right |
| 6 bottom-left | 7 bottom | 8 bottom-right |

Direction operands accept these names, aliases NW/N/NE/W/STAY/E/SW/S/SE, a literal/constant code, or a register. The codes are distinct from observations in the suffixed read-only registers. Diagonal movement requires only an unoccupied, traversable destination. Attack, send, spawn and deposit may target all eight surrounding tiles; only deposit and move also accept the center.

Each tile exposes raw ground energy and a separate structural tag. For example, `mov top-energy -> r0` and `mov top-tags -> r1`. Tags: `GROUND=0`, `FRIEND=1` (including oneself), `ENEMY=2`, `ROCK=3` (also `OBSTACLE`), `OUTSIDE=4`, `SAND=5`. Outside energy is zero. A covered resource remains beneath sand and cannot be harvested until the tile is cleared. Touch is refreshed at the start of each cycle independently of eyesight, including for blind ants.

### Eyesight (movement events and visual messages)

The optional `.eyesight` class declaration purchases a square radius, not a global vision setting. A radius of 2 covers a 5×5 square, 3 a 7×7 square and 4 a 9×9 square. Rock and sand do not obstruct eyesight. There is no passive tile scan, initial visibility stream, event for birth/terrain/energy changes, or event for a failed move. Only a successful move of another ant generates a sighting, if the movement destination is inside the observer's range (inclusive Chebyshev distance). The event is `[x,y,FRIEND|ENEMY]`, not the ant's ID, body size, energy or terrain. Moving observers use their committed end-of-cycle coordinates; newly born ants cannot witness the previous cycle. Events from actual moves still exist if the mover is subsequently killed. The sensing FIFO stores 64 events by default and drops the oldest on overflow. Return values may be stale.

`send tag` broadcasts the finite numeric payload (register, constant or literal; EMPTY is reserved) from the sender's tile. Every **other** ant whose own eyesight includes the sender receives `[senderX,senderY,tag]`; sender eyesight does not matter. Thus a blind ant can transmit, but cannot receive or sense. Enemy ants can receive broadcasts too, so the payload is not trusted. Inbox capacity defaults to 16; a full inbox drops new arrivals, independently of the sensing queue. Movement events and broadcasts are delivered at cycle commit, in deterministic action order, and are readable next cycle. Observers may be comatose; their queues continue to accumulate. `sense`, `send`, and `recv` have a base fee of 1 each, even on empty/unsuccessful attempts. Chemical marks remain unchanged (local `mark`/`read`).

Stage 15 and earlier archived modern programs retain four-output tile sensing and directional messages only when their complete historical configuration is used. In the new default profile, old four-output `sense`, two-operand `send` and one-output `recv` fail assembly. Migrate custom strategies explicitly; no silent source transformation is attempted.

Ground messages (user-written tags) are separate from structural tags and remain local to the current tile. `mark rV, TTL` accepts a duration literal, named constant or register; TTL must be an integer from 1 to `marking.maxTtl` (default 1,200). A successful message is visible for exactly TTL subsequent cycles. The fee is `costs.mark + ceil(TTL * marking.costPerCycle)` (default 1 + ceil(0.04 × TTL)); replacing a mark renews its timer. `read -> rV, rTTL` returns the remaining lifetime, or zero and `EMPTY` when absent. Marking EMPTY clears it immediately at commit. Payloads may be finite fractional numbers; EMPTY (-2147483648) is reserved.

### Map presets

| Map | Obstacles | Energy deposits |
|---|---|---|
| Rich Cave | Perlin rock/sand, obstacle threshold 0.18; 18% of obstacles movable | Threshold −0.02, amounts 120–1,400 |
| Desert | Sparse Perlin obstacles, threshold 0.43; 65% movable | Threshold 0.33, amounts 45–350 |
| Maze | Seeded depth-first maze, 3-tile corridors and 2-tile walls; 100% movable sand | Threshold 0.08, amounts 100–850 |

Set `world.type` to `rich-cave`, `desert` or `maze` in a partial configuration, or choose Map in the UI (switching presets resets only the preset-specific parameters). `world.sandFraction` controls the fraction of existing obstacles that are sand. The Maze ignores the Perlin obstacle threshold/scale but uses Perlin resources. All presets require connected, resource-proximate queens before spawning.

### Movable terrain

`build FROM, TO` moves one sand tile. The destination must be open and unoccupied at the beginning of that cycle; FROM and TO are distinct adjacent tiles. Default fee **30 energy**, minimum size **2,200**. Both are tunable as `costs.build` and `build.minSize`. Failed affordable attempts pay the entire fee. Rock is immovable. Terrain changes do not move or erase energy or ground messages. Builds resolve before other actions, in descending body size, then youngest-first, then lowest ID. Shared source or destination conflicts allow only the highest-ranked valid intent; no chaining newly placed sand or swapping into newly vacated sand locations in the same build phase. Ordinary movement still uses its original smaller-first priority against the post-build terrain.

## Economy and simulation

Spawning costs `ceil(costs.spawn + alpha*s + memoryCoeff*m² + codeCoeff*n² + eyesightCoeff*x³)`. With the default coefficient 20, eyesight overhead is 0, 20, 160, 540, and 1,280 for radii 0–4. This is parent-paid spawning overhead, not child energy or an ongoing fee; the initially placed queen still starts full (16,000 for each built-in colony). Body size s determines initial and maximum energy; m counts private numeric memory cells; n counts executable instructions, not labels/comments/metadata/constants. Each spawn attempt pays the base opcode fee; success pays the remainder. Each transfer limit is floor(body size × configured action factor).

Every cycle:
1. Refresh immediate touch from the committed world.
2. Evaluate one instruction per active ant without modifying world state.
3. Apply pending private VM writes and opcode fees.
4. Resolve valid build intents against the frozen terrain/occupation snapshot, by larger size, then younger age, then stable entity ID.
5. Resolve other world intents by smaller size, then younger age, then stable entity ID. Targets are fixed tile coordinates, resolved against the working world. Deliver visual movement events and broadcasts using committed observer coordinates after actions.
6. Advance the cycle, expire ground messages whose lifetime ended, and publish the result. Newborn and revived ants first execute in the next cycle.

A comatose ant retains data and queues, but its instruction pointer resets to zero. Energy can revive it. A later attack on it when it is still at zero removes it. The only colony with active (positive-energy) ants earns a **military victory** at the end of the committed cycle, even if its opponent has living comatose ants. If neither colony is active, the match draws. If both are active at the cycle limit, the colony holding more total energy in its ants earns a **resource victory**; an exact tie draws. Ground energy, cumulative harvest and population are not scores. Same-cycle revival is counted before determining the result. Complete pre-stage-20 benchmark profiles retain their original elimination-only outcomes.

Independent seeded Perlin fields produce cave/desert terrain and all resource amounts; seeded DFS carves connected maze corridors. The map generator computes traversable connected components and multi-source BFS resource distances using eight-neighbor movement. It validates queen positions before spawning, retries deterministically within the configured budget, or reports a map-generation error.

## Project layout

- `index.html`, `style.css` — standalone browser UI
- `src/config.js` — constants, costs, validation and seeded RNG
- `src/assembler.js` — parser, labels, constants and validation
- `src/vm.js` — bounded, side-effect-free instruction evaluation
- `src/world.js` — seeded Perlin fields, BFS, connectivity and observations
- `src/engine.js` — world state and two-phase simulation
- `src/champions.js`, `src/challenger.js`, `src/empire.js`, `src/engineers.js`, `src/solo-tuned.js`, `src/solo-free.js`, `src/visual-colonies.js`, `src/colonies.js` — archived and current seven policies, legacy controllers and editable templates
- `src/app.js` — editor, controls, canvas renderer and local persistence
- `tools/`, `tournament/` — reproducible evolutionary tournament, match records, standings, and champion embedding
- `tests/` — dependency-free core, tournament verification, and browser-like DOM smoke tests
- `vibe/` — approved design snapshot, plan, report and checkpoint

## Tournament results

Each generation contained 16 distinct class-program strategies. Each pair played mirrored matches: 240 games per generation, 480 total. The historical 48×32 baseline had only draws; the 64×64 replay with the active-ant victory rule produced 110 decisive games. The two highest-ranked programs changed, and the former champion placed third. All earlier candidate programs and pairings were kept fixed for a controlled comparison. Replay the archived 64×64 profile exactly with `node tools/replay-tournament.js`. To select the historical tuned champions instead, explicitly run `node tools/embed-champions.js tournament/tuned/champions.json`. The original evolution runner remains available for creating fresh cohorts under the explicitly archived stage-09 rules (default output: tournament/new-evolution).

The later four guided cohorts (960 selection matches) retain the same rules, with explicit, individually authored mutation rationales and per-colony action logs. A separate 246-match benchmark compares their finalists against all 32 historical candidates and nine previous guided champions. See [reproduction instructions and archive](tournament/selection/README.md). Regenerate the archived first four pre-solo built-ins with `node tools/embed-specialized.js`; regenerate pre-solo Empire with `node tools/embed-empire.js`. The previous tuned release is immutable under `tournament/optimization/release`. Restore the original guided finalists with `node tools/embed-champions.js tournament/selection/champions.json`.

## Tests and limitations

Run `npm test` or `node --test tests/*.test.js` with a modern Node.js installation. Node is not needed to play. The core suite checks VM arithmetic, constants, bounds, map connectivity, phase ordering, contests, energy conservation, coma, combat, spawning, messaging, the approved tuning and active-ant victory rule, and deterministic built-in matches. The UI smoke harness executes the actual browser scripts with a simulated DOM and verifies event handling. Tournament verification additionally checks both cohorts, the mirrored schedule, mutation lineage, exact selected defaults, and reproducibility of a recorded match. The suite includes the visual perception and communication contract tests. The historical stage-08 suite had 57 passing tests, including guided lineage, archival completeness, 960 selection match records, 246 benchmark match records, and replay checks, plus six optimizer tests, two release-snapshot tests and five specialization/GUI tests and eight Empire tests.

**A real-browser visual check is still pending:** this environment's Chromium launcher lacks its browser executable and local preview access in the cloud browser was unavailable. The DOM and pure UI tests cover camera geometry, ant inspection, stepping and syntax tokenization, but do not prove actual rendering or browser portability. Open index.html, verify the canvas, editor collapse, controls, and settings in your browser. The MVP intentionally has no server, online competition, complex debugger, or external library.

## Automatic local parameter optimization

The guided champions now have a reproducible, resumable offline optimizer. It exposes 38 colony-policy parameters, tests legal one-coordinate mutations with identical opponents, map seeds and mirrored seats, and accepts strict fitness improvements. Run `npm run optimize -- --help` or read [the parameter reference and optimizer instructions](tournament/optimization/README.md). A budget-limited pilot is saved in `tournament/optimization/pilot/`; it is not a certified local maximum. The optimizer explicitly retains the historical 64×64 rules and cost profile, not the cheaper reproduction defaults. The original pilot snapshot and checkpoint remain immutable. Resume the old fingerprint on revision `efa2a1e` in a separate checkout, or run a fresh historical search on the current revision with a new output directory.

## Full playable-colony round robin

See [the five-colony tournament](tournament/round-robin/README.md) for
160 mirrored games on eight shared maps, evaluated at both 6,000 and 24,000
cycles. The archived game configuration and colony programs remain unchanged and replayable under their historical rules.
Separate horizon reports, raw match JSON and CSV tables are included.


## Stage 10: updated terrain and observation rules

The five stage-10 playable colonies use `DIR-energy`, `DIR-tags`, and expiring scout marks (240 cycles). Food thresholds previously expressed in multiples of eight are divided by eight; the exact encoded occupied-tile threshold edge is no longer present. Their sizes, memory budgets, instruction counts, and spawn costs are preserved. No construction tactic or map-specific retuning was added to these five policies. The old sources and every earlier contestant/report are retained. The stage-10 programs are available in [archived colony files](tournament/terrain/colonies/). At that stage, older programs containing bare observation registers, historical three-output sense (encoded tile information) or one-operand mark needed editing; no silent migration of arbitrary programs is attempted.

`Config.DEFAULT` uses the new rules; `Config.LEGACY`, `SPECIALIZATION`, and `HISTORICAL` retain the old instruction set, map generation, permanent marks and historical cycle limits for reproducible archival tests. The archived tools use those profiles explicitly. To reproduce the five-colony stage-10 benchmark across all map types run `node tools/terrain-benchmark.js --maps=1` (60 mirrored games at 24,000 cycles maximum); use a larger map count for meaningful ranking. See [terrain report](tournament/terrain/README.md).


## Stage 11: Engineers

The sixth colony is derived from Empire: it retains the scout and legionary programs, private exploration memory, reproductive centers and worker foraging. Builders (2,500 energy capacity; 14 memory cells) remember recent origins and clear movable sand when it blocks their selected travel bearing. They shift it to a vacant lateral tile, rather than directly behind the lane. They also shift rear sand toward a hostile flank or outward from an adjacent requesting queen/governor, building a local perimeter. They check destination tags and ground energy, keep a construction reserve, and pay the unchanged engine fees. The checks are local and may become stale before commit; full wall effectiveness and global connectivity are not guaranteed.

Hungry builders and brood ants broadcast encoded local coordinates. Workers process requests before general donations, check that the requested tile is adjacent and friendly, and attempt to deposit 350 energy when they have at least 680. They still harvest and use Empire's other behavior. The VM exposes no authenticated sender/role, so requests are advisory and recipient checks are best-effort. Brood ants only attempt the expensive builder slot if sand or a substantial energy patch is locally visible and the spawn threshold is met; otherwise they hatch a scout.

Run `node tools/engineers-colony.js` to regenerate the archived pre-solo programs or inspect [six editable class files](tournament/engineers/colonies/). Run `node tools/engineers-benchmark.js --maps=2 --seed=engineers-v1 --out=tournament/engineers/replay.json` to reproduce the 60-match final sample without overwriting the archive. The separate pilot and matched-seed/holdout results, action counts and limitations are documented in [the Engineers report](tournament/engineers/README.md). At stage 11 all five preexisting playable policies, game rules and previous match records were unchanged.

## Stage 20 — victory conditions and diagnostic experiments

The default cap remains 32,000 cycles. All seven policies and action costs are unchanged. The UI identifies military and resource victories separately. See [experiment report](tournament/victory-experiments/README.md). Reproduce with `node tools/victory-experiments.js --jobs=8` and `node tools/victory-report.js`. The controls change benchmark worlds/caps only, not the production defaults.

## Campaign (stage 21)

Open `index.html` directly: the campaign is now the default game mode. Its
thirteen fixed levels use the exact arenas and starting positions from
[vibe/21-campaign-design.md](vibe/21-campaign-design.md). Write a colony starting
with an idle size-16,000 queen. Add/edit classes in the existing editor, run or
step the attempt, and use the debugger and Stats to inspect behavior. **Retry**
starts a fresh world with the current source. A successful attempt unlocks the
next level; select any unlocked level to revisit it with the same source.
The browser saves the current source, selected level and contiguous completion
count locally, not the running simulation. **Sandbox** restores the existing
two-colony editor, selectable map/seed, and configurable rules independently.

Solo levels 1, 2, 3 and 6 require at least one active player ant at the full
cycle cap and net ground-energy depletion of at least half of the initial
stock (including enclosed food). A duel passes only on a player military or
resource victory. A draw, extinction, insufficient depletion or runtime fault
fails. Campaign costs, maps, opponents and starting conditions are fixed.
The starting queen must have `.size 16000`; other classes use ordinary rules.

### Play from the terminal (human or AI)

No backend, API key, or external model is needed. Node runs the same campaign
module as the browser:

```sh
node tools/campaign.js list --json
node tools/campaign.js describe --level=3 --json
node tools/campaign.js run --level=3 --colony=path/to/colony.json --json
node tools/campaign.js submit --level=1 --colony=path/to/colony.json --json
node tools/campaign.js progress --json
```

Use either a colony manifest with `id`, `name`, `queen` and `files` (relative
paths to assembly files), as in `tournament/competitive/colonies/`, or an
embedded definition with `classes: [{file, source}]`. A minimal initial
manifest can point to `queen.ant` containing:

```ant
.class queen
.size 16000
.memory 0
mov 1 -> r0
```

`describe` returns the exact row-major terrain and food arrays, starts, seed,
objectives and cap. `run` is a read-only trial on any level, including locked
ones. `submit` records an official attempt only on an unlocked level; a pass
on the first uncleared level unlocks the next. Failed valid attempts retain
the revised source but do not unlock anything. Invalid assembly or queen size
does not overwrite progress. Omitting `--level` or `--colony` on run/submit
uses the saved current level/source (initially level 1 and an idle queen).
The terminal keeps progress in `.ant-game-campaign.json` in the current working
directory; use `--progress=path/to/file.json` to keep separate campaigns.
Browser and terminal progress are independent local saves, not synced accounts.

JSON results include terminal outcome, cycles, current ant counts and energy,
net depletion, action and opcode-fee counters, fault count and bounded logs.
Add `--timeline` for 1,000-cycle samples or `--timeline=2000` for a custom
positive interval. Exit codes: 0 pass/query, 1 completed failed attempt, 2
invalid command/source or I/O error. In particular, a failed attempt is not
a command failure in the JSON protocol; inspect `passed` and `outcome`.

AI players should inspect the current level and the language reference above,
edit only their own colony files, run read-only trials, diagnose movement,
energy or combat failures, and submit the passing program. Carry it forward
and iterate; do not change campaign fixtures, opponent programs or costs.
The fixed coordinates are intentionally inspectable, not hidden test data.
