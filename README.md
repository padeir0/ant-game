# Ant Game

A dependency-free, client-side programming game. Write tiny assembly programs for ants, select two competing colonies, and observe their distributed behavior on a procedurally generated grid.

## Play

Extract the archive and open **index.html** in a modern browser. No build step, server, account, network, or runtime installation is required. If you prefer static HTTP hosting, run `python3 -m http.server 8000` inside the project and open `http://localhost:8000`.

The first three of five built-in colonies are the cost-recalibrated tuned pilot versions of Predator Longstride (S4-01), Shock Lancers (S4-07), and Predator Vanguard (S4-02). They descend from four guided generations, then an automatic 38-parameter optimization pilot. The pilot is budget-exhausted, not a verified local maximum. The fourth colony, **Federation**, has five classes (queen, worker, scout, defender, sub-queen). The fifth colony, **Empire**, uses private exploration memory, persistent reproduction and threat-responsive behavior. See [Empire strategy and results](tournament/empire/README.md). See [specialization report](tournament/specialization/README.md) for its strategy and 156 matches against the champions. See [final release report](FINAL-REPORT.md), [champion strategies](tournament/selection/champions.md), and [optimization report](tournament/optimization/README.md). All 96 original and new contestants are archived, with individual editable class files under `tournament/selection/contestants/`. Start the match, pause, step a global instruction cycle, adjust playback speed, or restart. Choose a world seed to reproduce a map. Green dots represent ground energy, gray squares are obstacles, colored dots are ants, and hollow dots are comatose ants.

### Edit a colony

1. Choose the colony to edit using **Editing side**.
2. Duplicate a built-in colony to obtain editable files, or create a new one.
3. Add, rename, or delete class files. Choose which class is the initial queen.
4. Write code, press **Validate**, then restart the match to use the edited code.

The editor can be hidden. Source changes never silently change programs in the running simulation. Custom colonies are saved in browser-local storage when supported. Built-ins are read-only; duplicate them to edit.

### Configure

**Settings** exposes the JSON configuration used for instruction fees, resizing, Perlin noise, starting placements, energy transfer factors, sensing/inbox limits, spawn costs, and match limits. Apply changes and restart. Defaults are centralized in `src/config.js`. The approved terrain is 64×64, with richer energy deposits (120–1400), obstacle threshold 0.18, faster energy-stealing attacks (0.65 × size), harvest limit 0.30 × size, and movement cost 1. Current spawn overhead coefficients are memory 0.03 and code 0.005 (stage 07 was 0.3 and 0.005; older tournaments used 0.6 and 0.018); alpha remains 1 and the spawn fee remains 36.

## The VM

Each ant has 8 writable registers (`r0`…`r7`), 9 read-only neighborhood registers, class-sized private numeric memory, a program counter, a sensing FIFO and an inbox FIFO. Registers and memory are JavaScript Numbers (binary64). There is no arbitrary JS evaluation or global shared state.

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

A class file requires `.class`, `.size`, and `.memory`. A `.const` defines a number; a comma-separated `.enum` assigns 0, 1, 2, … within that declaration. Constants are class-local. Both `; comment` and `# comment` are accepted. Labels introduce destinations for `goto LABEL if rA`. A nonzero condition takes the branch; falling through the end wraps to the first instruction. Names of classes, labels, and constants are case-sensitive. Opcode and register names are case-insensitive.

### Instructions

| Instruction | Behavior |
|---|---|
| `mov VALUE -> rD` | Copy a literal, constant, or source register. |
| `load [rA] -> rD`, `store rV -> [rA]` | Address private memory by integer register value. |
| `add/sub/mul/div/mod rA, rB -> rD` | Numeric arithmetic; division is floating-point. |
| `floor/ceil/abs/sqrt/sin/cos rA -> rD` | Scalar math; angles in radians. |
| `atan2 rY, rX -> rD` | Vector angle in radians. |
| `set-g/set-l/set-ge/set-le/set-e/set-ne rA, rB -> rD` | Write 0 or 1. |
| `goto LABEL if rA` | Conditional branch. |
| `energy -> rD`, `position -> rX, rY` | Beginning-of-cycle state. |
| `sense -> rX, rY, rInfo` | Pop one local tile event; empty returns (-1, -1, 0). |
| `send dir, rV`, `recv -> rD` | Send/poll numeric messages. Empty inbox returns EMPTY. |
| `mark rV`, `read -> rD` | Write/read one numeric ground mark. EMPTY clears a mark. |
| `move dir` | Attempt a neighboring move; HERE is a paid no-op. |
| `harvest` | Refill energy from the ground beneath the ant. |
| `deposit dir, rV` | Transfer energy to the target tile or ant; HERE deposits on ground. |
| `attack dir` | Steal energy; attacking a zero-energy ant kills it. |
| `spawn CLASS, dir` | Spawn another class of the same colony, on an empty adjacent tile. |
| `rand rA -> rD` | Seeded random integer in [0, rA). Bound must be a positive safe integer. |

`rD` is writable r0–r7. Inputs such as `rA` can also be neighborhood registers. Nonfinite results and invalid integer addresses/energy quantities are runtime faults. Comparisons take exactly two source registers and one writable destination.

Direction codes and neighborhood register names:

| 0 top-left | 1 top | 2 top-right |
|---|---|---|
| 3 left | 4 here | 5 right |
| 6 bottom-left | 7 bottom | 8 bottom-right |

Direction operands accept these names, aliases NW/N/NE/W/STAY/E/SW/S/SE, a literal/constant code, or a register. The codes are distinct from the observations held in the named read-only registers. Diagonal movement requires only an unoccupied, traversable destination. Attack, send, spawn and deposit may target all eight surrounding tiles; only deposit and move also accept the center.

A tile observation is `8 * groundEnergy + kind`. Kind = 0 (empty ground), 1 (friend, including oneself), 2 (enemy), 3 (obstacle), 4 (outside). Use remainder by 8 for the kind, then subtract it and divide by 8 for energy. Built-in constants: `TILE_BASE`, `GROUND`, `FRIEND`, `ENEMY`, `OBSTACLE`, `OUTSIDE`, and `EMPTY` (-2147483648). Messages/marks can hold finite fractional numbers; EMPTY is reserved.

## Economy and simulation

Spawning costs `ceil(costs.spawn + alpha*s + memoryCoeff*m² + codeCoeff*n²)`. Body size s determines initial and maximum energy; m counts private numeric memory cells; n counts executable instructions, not labels/comments/metadata/constants. Each spawn attempt pays the base opcode fee; success pays the remainder. Each transfer limit is floor(body size × configured action factor).

Every cycle:
1. Produce observations from the committed world.
2. Evaluate one instruction per active ant without modifying world state.
3. Apply pending private VM writes and opcode fees.
4. Resolve queued world intents by smaller size, then younger age, then stable entity ID. Targets are fixed tile coordinates, resolved against the working world.
5. Publish the result. Newborn and revived ants first execute in the next cycle.

A comatose ant retains data and queues, but its instruction pointer resets to zero. Energy can revive it. A later attack on it when it is still at zero removes it. The only colony with active (positive-energy) ants wins at the end of the committed cycle, even if its opponent has living comatose ants. If neither colony is active, the match draws; if both remain active at the cycle limit, it draws. Same-cycle revival is counted before determining the result.

Independent seeded Perlin fields produce terrain and resource amounts. The map generator computes traversable connected components and multi-source BFS resource distances using eight-neighbor movement. It validates queen positions before spawning, retries deterministically within the configured budget, or reports a map-generation error.

## Project layout

- `index.html`, `style.css` — standalone browser UI
- `src/config.js` — constants, costs, validation and seeded RNG
- `src/assembler.js` — parser, labels, constants and validation
- `src/vm.js` — bounded, side-effect-free instruction evaluation
- `src/world.js` — seeded Perlin fields, BFS, connectivity and observations
- `src/engine.js` — world state and two-phase simulation
- `src/champions.js`, `src/challenger.js`, `src/empire.js`, `src/colonies.js` — three recalibrated champions, Federation, Empire, legacy controllers and editable templates
- `src/app.js` — editor, controls, canvas renderer and local persistence
- `tools/`, `tournament/` — reproducible evolutionary tournament, match records, standings, and champion embedding
- `tests/` — dependency-free core, tournament verification, and browser-like DOM smoke tests
- `vibe/` — approved design snapshot, plan, report and checkpoint

## Tournament results

Each generation contained 16 distinct class-program strategies. Each pair played mirrored matches: 240 games per generation, 480 total. The historical 48×32 baseline had only draws; the 64×64 replay with the active-ant victory rule produced 110 decisive games. The two highest-ranked programs changed, and the former champion placed third. All earlier candidate programs and pairings were kept fixed for a controlled comparison. Replay the archived 64×64 profile exactly with `node tools/replay-tournament.js`. To select the historical tuned champions instead, explicitly run `node tools/embed-champions.js tournament/tuned/champions.json`. The original evolution runner remains available for creating fresh cohorts under the current rules (default output: tournament/new-evolution).

The later four guided cohorts (960 selection matches) retain the same rules, with explicit, individually authored mutation rationales and per-colony action logs. A separate 246-match benchmark compares their finalists against all 32 historical candidates and nine previous guided champions. See [reproduction instructions and archive](tournament/selection/README.md). Regenerate the first four built-ins with `node tools/embed-specialized.js`; regenerate Empire with `node tools/embed-empire.js`. The previous tuned release is immutable under `tournament/optimization/release`. Restore the original guided finalists with `node tools/embed-champions.js tournament/selection/champions.json`.

## Tests and limitations

Run `npm test` or `node --test tests/*.test.js` with a modern Node.js installation. Node is not needed to play. The core suite checks VM arithmetic, constants, bounds, map connectivity, phase ordering, contests, energy conservation, coma, combat, spawning, messaging, the approved tuning and active-ant victory rule, and deterministic built-in matches. The UI smoke harness executes the actual browser scripts with a simulated DOM and verifies event handling. Tournament verification additionally checks both cohorts, the mirrored schedule, mutation lineage, exact selected defaults, and reproducibility of a recorded match. All 57 automated tests passed, including guided lineage, archival completeness, 960 selection match records, 246 benchmark match records, and replay checks, plus six optimizer tests, two release-snapshot tests and five specialization/GUI tests and eight Empire tests.

**A real-browser visual check is still pending:** this environment's Chromium launcher was present but its browser executable was missing. The DOM smoke test passed; it does not prove actual rendering or browser portability. Open index.html, verify the canvas, editor collapse, controls, and settings in your browser. The MVP intentionally has no server, online competition, complex debugger, or external library.

## Automatic local parameter optimization

The guided champions now have a reproducible, resumable offline optimizer. It exposes 38 colony-policy parameters, tests legal one-coordinate mutations with identical opponents, map seeds and mirrored seats, and accepts strict fitness improvements. Run `npm run optimize -- --help` or read [the parameter reference and optimizer instructions](tournament/optimization/README.md). A budget-limited pilot is saved in `tournament/optimization/pilot/`; it is not a certified local maximum. The optimizer explicitly retains the historical 64×64 rules and cost profile, not the cheaper reproduction defaults. The original pilot snapshot and checkpoint remain immutable. Resume the old fingerprint on revision `efa2a1e` in a separate checkout, or run a fresh historical search on the current revision with a new output directory.

## Full playable-colony round robin

See [the five-colony tournament](tournament/round-robin/README.md) for
160 mirrored games on eight shared maps, evaluated at both 6,000 and 24,000
cycles. The prior game configuration and all colony programs are unchanged.
Separate horizon reports, raw match JSON and CSV tables are included.
