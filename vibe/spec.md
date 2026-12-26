# Ant Game — MVP specification

**Status:** Proposal for review  
**Scope:** Standalone project description; no repository, implementation, or development plan.  
**Authority:** The author's decisions recorded in the discussion take precedence over proposed defaults.

## 1. Objective

Ant Game is a client-side browser game in which players program competing colonies rather than control individual ants. Each colony consists of autonomous ants executing a small, game-specific assembly language. Local perception, local communication, finite energy, and the cost of memory create an incentive to develop efficient distributed strategies.

The MVP must let a player select two colonies, inspect their code, edit or create ant classes, run a match, and observe its outcome without a server or account.

## 2. World and entities

### 2.1 World

- A finite rectangular two-dimensional grid.
- Each tile is either traversable ground or an impassable obstacle. A ground tile can contain energy, a single ant, and an optional numeric mark. Obstacles cannot contain ants, energy, or marks.
- Every ant occupies exactly one tile, regardless of its body size.
- Each ant belongs to exactly one colony and one class.
- Energy is the sole resource. There are no separate food inventories, health points, or carried items.
- Each ant observes a 3×3 neighborhood centered on its own tile and may move to any of those nine positions, including the current tile. The eight surrounding positions are adjacent for movement. Diagonal moves require only a traversable, unoccupied destination; orthogonal corner clearance is not required. Movement to the center is a no-op. **Proposed:** No wrapping at the edges; other local interactions may target the same eight neighboring tiles where appropriate. World dimensions, terrain and resource generation parameters, and generation seed are configurable.

#### 2.1.1 Procedural world generation

The world is generated before any queen is spawned. Use seeded two-dimensional Perlin noise to create a map containing both obstacles and ground-energy resources. Initial queen positions are selected only after the map is complete and its connectivity has been validated.

Every valid starting position must satisfy the following requirements:

- The queen occupies a traversable tile, distinct from every other queen's starting tile.
- At least one adjacent traversable tile is not selected as another queen's starting position; a queen cannot start completely enclosed or unable to reach a neighboring tile.
- Ground energy is present within a configurable short traversable-path distance of the starting tile.
- All queen starting positions belong to the same connected component of traversable tiles. A path of traversable tiles using the same eight-neighbor movement rules as the VM must connect every pair of queens before any ants occupy the map.

**Approved generation procedure:**

1. Generate terrain using a seeded Perlin-noise field and an obstacle threshold.
2. Generate ground energy on traversable tiles using a separate seeded Perlin-noise field, with configurable energy density and amounts. Ensure the final map contains both resources and obstacles.
3. Label the connected components of the traversable grid (breadth-first or depth-first search), using the same neighbor and diagonal legality rules as movement. A multi-source breadth-first search starting from positive-energy tiles also computes each reachable tile's shortest path distance to a resource.
4. Within a single component, choose distinct queen starting positions satisfying the resource-distance limit and each queen's adjacent-space requirement. Optionally enforce a configurable minimum distance between queens to avoid immediate combat.
5. Validate all placements before spawning any queen. If no valid set of starting positions exists, deterministically retry generation a bounded number of times using derived seeds; if those attempts fail, report a map-generation error and do not start the match. Never begin a match with disconnected or enclosed queens.

The same generation seed and configuration must produce the same terrain, ground energy, and starting positions. The initial resource-distance threshold, Perlin noise scales, thresholds, densities, retry budget, and optional separation distance remain configurable tuning choices. No path is guaranteed to remain unoccupied once the match begins; the guarantee concerns static terrain connectivity at initialization.

For the MVP, obstacles are static for the entire match, and do not consume or produce energy.

**Approved current terrain/economy defaults:** 64×64 grid; Perlin obstacle scale 5.5 and threshold 0.18; resource scale 4 and threshold −0.02; ground-energy minimum 120 and maximum 1400; minimum queen path distance 10. Harvest limit factor 0.30, attack limit factor 0.65, and move instruction fee 1. Other parameters retain their prior defaults; see src/config.js for the complete configuration.

### 2.2 Ants

An ant has:

| Field | Meaning |
|---|---|
| Colony and class | Ownership and immutable program definition |
| Position | Tile coordinates |
| Birth cycle | Cycle in which the ant was born; used only to break contests |
| Size, `s` | Maximum energy and energy initially present at birth |
| Energy, `e` | Current energy, from zero to `s` |
| Registers | Eight writable general-purpose registers, `r0` through `r7` |
| Neighborhood registers | Nine additional read-only registers for the entire 3×3 neighborhood, including the ant's current tile; see section 5.1 |
| Memory | Private array of `m` addressable words, indexed from 0 through `m-1` |
| Instruction pointer | Next instruction to execute |
| Sensing queue | Private FIFO of local observations |
| Inbox | Private bounded FIFO of numeric messages; integer-only or finite-number payload policy is specified in section 5.3 |

The queen is not a special entity. She is simply a large ant with sufficient energy capacity to spawn other ants. Other classes may reproduce too if they can afford the spawning cost.

All ants of a given class share immutable program code, but never mutable registers, memory, queues, or instruction pointers. Neighbor registers are supplied by the simulation, not shared mutable memory. Code cannot access another ant's VM or the global simulation directly.

Writable registers and private memory cells store JavaScript `Number` values (double-precision IEEE 754 floating-point numbers), rather than fixed-width 32-bit integers. Fractional values are valid and can be used for vector calculations. The memory size `m` counts addressable numeric cells. Spawning charges separately for both memory size and the instruction count of the ant's class (section 3.3).

**Proposed:** Registers and memory cells are zero-initialized at birth; memory may have zero cells. Keep body size, energy, tile coordinates, memory addresses, and memory sizes as safe integers, even though the VM can compute fractional numbers. World-action operands that require integer quantities must be validated. Global resource counters must not silently lose integer precision. Reject nonfinite literals and arithmetic results (NaN and infinities), treating them as validation errors or runtime faults rather than allowing them to enter VM state.

### 2.3 Ant classes and colonies

A colony definition contains at least one ant-class source file and identifies its starting queen class. A class file defines a class's name, size, memory size, compile-time constants, and instruction sequence; the assembled instruction count determines its code-size charge. A class may refer to another class from the same colony by name when spawning.

Example source syntax (proposed, illustrative):

```asm
.class worker
.size 256
.memory 16

.const LOW_ENERGY 64
.const PI 3.141592653589793
.enum NW, N, NE, W, STAY, E, SW, S, SE

start:
    energy -> r0
    mov LOW_ENERGY -> r1
    set-l r0, r1 -> r2
    goto refuel if r2
    ; ... other behavior ...
    mov 1 -> r7
    goto start if r7

refuel:
    harvest
    mov 1 -> r7
    goto start if r7
```

The example illustrates syntax, not a complete colony strategy. A class is not inherently a worker, soldier, scout, or queen; behavior and configuration define its role.

## 3. Simulation and energy economy

### 3.1 Global cycles

The simulation advances in discrete global cycles. At every cycle, each non-comatose living ant attempts exactly one instruction. Registers and private memory persist; the instruction pointer normally persists, except that entering coma resets execution to the beginning of the program.

The simulation uses two strictly separated phases: **evaluate all instructions, then resolve and commit all transactions**. No instruction may observe a world modification or energy transaction produced by another instruction during the same evaluation phase.

1. **Snapshot:** Freeze the cycle's world state, identify active ants, refresh their nine neighborhood registers, and enqueue sensing observations from changes since the previous cycle.
2. **Evaluate:** Evaluate one instruction per active ant against this snapshot and its own VM state. Record pending private-state changes, instruction-energy charges, and any world-action intents, including the target tile and operands. Do not modify world state or apply any energy transaction during this phase.
3. **Resolve and commit:** After all evaluations are complete, apply the queued energy transactions and world modifications in the prescribed deterministic order. Resolve contests before applying conflicting effects.
4. **Next cycle:** Publish the committed world state. Newly spawned or revived ants first execute in the next cycle.

#### 3.1.1 Contest priority

Whenever multiple ants contest a tile, resource, or target:

1. Smaller body size wins priority.
2. If sizes are equal, the younger ant wins priority (the larger birth-cycle number).
3. **Proposed final tie-breaker:** If both size and birth cycle match, use the smaller stable entity ID.

Size and age do not otherwise change instruction rate, instruction latency, or movement distance: every active ant still attempts one instruction per global cycle. Independent intents do not gain any advantage from the priority rule.

#### 3.1.2 Proposed commit procedure

- Commit pending private VM changes for affordable instructions, then apply all assessed opcode fees before world-action intents. Instruction affordability uses the beginning-of-cycle energy, not potential income from another ant's queued action. A coma reset from paying the fee overrides any pending instruction-pointer advance.
- Resolve queued world-action intents in contest-priority order. Independent actions commute; the priority is observable only when effects interact. Each intent is validated against the working world state at the time it is applied.
- For the MVP, target coordinates are fixed during evaluation. Tile-addressed actions interact with the tile and its occupant at commit time, if any. Movement to another tile and spawning compete for currently unoccupied, traversable destination tiles; a tile vacated by an earlier committed action may become available. A later conflicting action fails if its target is no longer valid.
- Apply the energy transfers, occupancy changes, marks, spawns, and message deliveries associated with each valid action atomically. A killed ant's pending world action is canceled. An affordable action evaluated before the ant became comatose may still commit (for example, a harvest that restores its energy).
- Any transition to zero energy resets the instruction pointer to the first instruction; even if the ant is revived later in the same commit, it resumes at the beginning on the next cycle.
- Publish the resulting state only after the entire commit is complete. No message sent in this cycle is visible to a `recv` evaluated in this cycle.

This phase order, and in particular tile-versus-entity target binding and movement into recently vacated tiles, is a proposal to be approved before implementation.

The simulation is independent of rendering and playback speed. With the same initial state, programs, configuration, and random seed, a match must produce the same sequence of states.

### 3.2 Instruction costs and coma

Each opcode has a configurable positive energy cost. Perception and actions can be more expensive than arithmetic or control flow. Costs are defined centrally rather than embedded throughout the VM so the author can tune them easily.

An ant at zero energy is comatose: it occupies its tile, does not execute, and restarts its program from the first instruction when revived by an energy transfer. It does not resume at its previous instruction pointer.

**Proposed:** Coma resets the instruction pointer only; private memory, writable register contents, and queues survive. If an instruction cannot afford its base cost from the snapshot, it produces no effects other than a queued charge of the remaining energy. An affordable instruction queues its base fee even if its operands or world action cannot be satisfied. All charges are applied in the commit phase, not during instruction evaluation.

### 3.3 Spawning

To create an ant belonging to a class with body size `s`, memory size `m`, and program length `n`, the parent must pay:

```
E_spawn(s, m, n) = E0 + alpha * s + k_mem * m^2 + k_code * n^2
```

- `E0`: fixed spawning overhead.
- `alpha * s`: body-energy component.
- `k_mem * m^2`: quadratic cost of private memory.
- `k_code * n^2`: quadratic cost of the class's executable instruction count.
- The eight general-purpose registers and nine read-only neighborhood registers are fixed and not counted in `m`.
- The parent pays the code-size charge for each child, even though the engine shares the class's immutable code across instances.

**Proposed counting rule:** `n` is the number of instructions in the assembled class program, including instructions that may be unreachable at runtime. Labels, comments, class metadata, and compile-time constant declarations do not count. Each real instruction counts once, regardless of how often it executes. There is no inlining of other class programs into a parent class's count.

- The child starts with `s` energy and zeroed VM state on an unoccupied, traversable adjacent tile.
- The parent must belong to the same colony as the referenced class and have sufficient energy to afford the spawn.

Thus larger bodies are more expensive to create, and both private memory and program length have progressively increasing marginal costs. Concise specialized classes can be cheaper to reproduce than large, general-purpose classes. A small ant whose maximum energy is below a spawning cost can never create that class.

**Proposed:** The formula is the total successful spawning cost; `E0` includes the ordinary spawn-attempt fee. An unsuccessful attempt pays only that fee. Require `alpha >= 1`, `k_mem > 0`, `k_code > 0`, and `E0 > 0`, and round the cost upward to an integer if coefficients are fractional. All coefficients are independently configurable. This prevents a birth from creating net energy.

### 3.4 Energy actions

| Action | Behavior |
|---|---|
| Move | Move one step in any of the eight surrounding directions into a traversable, empty tile; diagonal movement needs no corner clearance. A move to the current tile is a no-op. |
| Harvest | Replenish the ant's energy directly from ground energy beneath it, up to its capacity, when the queued action commits. |
| Deposit | Queue a transfer of the specified energy to the current or an adjacent tile. If an adjacent tile contains an ant at resolution, transfer energy to that ant instead. |
| Attack | Steal energy from an ant on an adjacent tile. A target reduced to zero enters coma. Attacking a target that is already at zero kills and removes it. |
| Spawn | Create an ant of a specified class on an adjacent, traversable, empty tile and pay its creation cost. |

**Size-dependent action limits:** The maximum energy transferred by an attack, harvest, or deposit is proportional to the size of the acting ant. Each action has a configurable proportionality factor, independent of the spawning-cost coefficients.

**Proposed formulas** (integer energy units):

```
harvestLimit(s) = floor(beta_harvest * s)
attackLimit(s)  = floor(beta_attack  * s)
depositLimit(s) = floor(beta_deposit * s)
```

The configured nonnegative factors allow each action to be tuned separately. Actual transfer amounts are additionally limited by the requested amount (deposit), the source's available energy, and the recipient's remaining capacity where applicable. No transfer can produce negative energy or exceed capacity.

**Proposed resolution details:**

- Movement, spawning, and deposition cannot target obstacles or out-of-bounds tiles. Attempts to attack or send to such tiles cannot affect another ant. Failed actions still pay their configured attempt fee.
- Depositing on one's own tile always places energy on the ground. This establishes the explicit exception needed to deposit beneath the ant itself.
- An adjacent transfer may revive any ant, including an opponent. Ownership is not a restriction on energy exchange.
- An attack steals only what the attacker can store. A hit on a zero-energy target kills it, even if the attacker has no spare storage. HP is not a separate concept.
- A successful transfer from a source always decreases the source by the amount actually received, excluding the instruction fee. No energy is generated by transfers; action costs and spawning overhead dissipate energy.
- Contested actions follow the size-then-age priority in section 3.1.1; never depend on JavaScript iteration order. **Proposed:** Combat hits are resolved individually, so a later hit on an already-comatose target can kill it even in the same cycle.
- Unsuccessful actions do not mutate the world, but still consume their instruction fee. The precise commit ordering is described in section 3.1.2 as a proposal.

## 4. Ant language

### 4.1 Design

Implement a small interpreter in JavaScript, not an interpreter for JavaScript itself. Source is parsed and validated into immutable instruction lists before a match. No `eval`, arbitrary host calls, dynamic allocation, recursion, shared mutable state, or unrestricted I/O is needed.

All instructions run in constant bounded time, or with an engine-defined bounded cost. One instruction per global cycle avoids an unbounded execution loop inside a cycle. Programs can loop indefinitely across cycles only while the ant has sufficient energy.

The language uses named labels as branch targets, eight general-purpose registers, nine additional read-only neighborhood registers, and an indexed private numeric memory array. Its only control-flow operation is conditional `goto`.

### 4.2 Constants

The language supports compile-time numeric constants, defined either explicitly or through enumeration. Constants are immutable, resolve during assembly, and occupy no per-ant memory cells or executable instruction slots.

**Proposed source syntax:**

```asm
.const LOW_ENERGY 64
.const PI 3.141592653589793
.const HALF 0.5

.enum SEEK, RETURN, DEFEND
.enum NW, N, NE, W, STAY, E, SW, S, SE

mov LOW_ENERGY -> r0
mov DEFEND -> r1
move NE
```

- `.const NAME VALUE` introduces a named numerical literal. Fractional values are allowed.
- `.enum NAME1, NAME2, ...` introduces a sequence of named integer constants beginning at zero, incrementing by one for each item; each enumeration starts independently at zero.
- Constants are class-local, can be used wherever the grammar accepts an immediate literal (including a `mov` value or direction code), and cannot be assigned to at runtime. The comparison opcodes continue to accept exactly two input registers and one destination register.
- Constant names are resolved during assembly; duplicate definitions, invalid identifiers, nonfinite literal values, and unresolved references produce assembly errors. The exact declaration grammar remains proposed.

### 4.3 Instruction signatures

Operands and separators below are a proposed textual grammar, not an implementation. `rD` is a writable destination register; `rA`, `rB`, and `rV` are source registers. A source may be any general-purpose or read-only neighbor register; a destination must be a general-purpose register. `dir` denotes a direction operand. **Proposed:** It can be a directional name, a numeric literal, a compile-time constant, or a register holding a direction code from 0 to 8, using the row-major order in section 5.1. The current tile (HERE, code 4) is a legal movement destination; a `move` to HERE is a no-op that still pays its normal instruction fee. Spawn, attack, and send target surrounding tiles only; deposit may also target HERE. This extends adjacent interactions to the eight surrounding tiles as a proposal, with no self-spawning, self-attack, or self-send.

| Instruction | Semantics |
|---|---|
| `mov VALUE -> rD` | Copy a numeric literal, named constant, or register into rD. |
| `load [rA] -> rD` | Read private memory at address rA. |
| `store rV -> [rA]` | Write private memory at address rA. |
| `add rA, rB -> rD` | Addition. |
| `sub rA, rB -> rD` | Subtraction. |
| `mul rA, rB -> rD` | Multiplication. |
| `div rA, rB -> rD` | Floating-point division (e.g., 1 / 2 = 0.5). |
| `mod rA, rB -> rD` | JavaScript numerical remainder. |
| `floor rA -> rD` | Round downward to the nearest integer, useful for addresses or tile/energy operands. |
| `ceil rA -> rD` | Round upward to the nearest integer. |
| `abs rA -> rD` | Proposed: absolute value. |
| `sqrt rA -> rD` | Proposed: square root, useful for vector lengths. |
| `sin rA -> rD` | Proposed: sine of an angle in radians. |
| `cos rA -> rD` | Proposed: cosine of an angle in radians. |
| `atan2 rY, rX -> rD` | Proposed: angle in radians of the vector (rX, rY), with the standard JavaScript Math.atan2 argument order. |
| `set-g rA, rB -> rD` | Greater than. |
| `set-l rA, rB -> rD` | Less than. |
| `set-ge rA, rB -> rD` | Greater than or equal. |
| `set-le rA, rB -> rD` | Less than or equal. |
| `set-e rA, rB -> rD` | Equality. |
| `set-ne rA, rB -> rD` | Inequality. |
| `goto LABEL if rA` | Branch to LABEL if rA is nonzero. |
| `energy -> rD` | Read own beginning-of-cycle energy. |
| `position -> rX, rY` | Read own beginning-of-cycle tile coordinates. |
| `sense -> rX, rY, rInfo` | Pop one sensing event into three registers. |
| `send dir, rV` | Send one numeric message to the ant on the target adjacent tile. |
| `recv -> rD` | Pop the oldest inbox message. |
| `mark rV` | Write a numeric mark on the current tile. |
| `read -> rD` | Read the mark on the current tile. |
| `move dir` | Attempt to move to any of the nine neighborhood positions. |
| `harvest` | Collect ground energy at current position. |
| `deposit dir, rV` | Transfer rV energy to the specified tile; direction may be HERE. |
| `attack dir` | Attack an ant on the adjacent tile. |
| `spawn CLASS, dir` | Attempt to spawn a named ant class on the adjacent tile. |
| `rand rA -> rD` | Optional proposed seeded random integer in [0, rA), useful for behavior diversification. |

The floating-point instructions operate on JavaScript Number values, with `floor` and `ceil` required in the MVP. The proposed additional mathematical operations support common vector computations without composing long loops. Each is subject to its own configurable opcode cost and the proposed nonfinite-result handling. **Proposed:** Reproducible matches use the same VM version and numerical implementation; bit-identical transcendental results across different JavaScript engines are not required for the MVP.

Every comparison writes exactly 0 or 1, including when source and destination registers overlap. Neighbor registers are always readable as ordinary source operands; for example, `mov left -> r0`. No instruction may write to them. An unconditional loop is expressible by branching on a register containing a nonzero value; no second branch opcode is necessary.

**Proposed:** Labels are resolved at assembly time. Falling through past the final instruction wraps to the first instruction. Invalid registers, writes to read-only registers, unknown labels, and invalid class references are assembly errors. Arithmetic uses JavaScript Number semantics, including fractional division and no forced truncation or 32-bit wraparound. **Proposed:** Nonfinite results, non-integer memory addresses, out-of-bounds access, invalid directions, and invalid integer-valued action operands fail predictably without exposing host state. Runtime faults queue the base cost and an instruction-pointer advance, subject to coma resetting the instruction pointer, and are surfaced through a bounded diagnostics log.

## 5. Perception and communication

### 5.1 Immediate neighbor registers

Every ant has nine read-only registers in addition to its eight general-purpose registers. They describe the complete 3×3 neighborhood centered on its current position. Proposed names and direction codes:

| Register | Direction code | Tile offset (dx, dy) |
|---|---:|---|
| `top-left` | 0 | (-1, -1) |
| `top` | 1 | (0, -1) |
| `top-right` | 2 | (1, -1) |
| `left` | 3 | (-1, 0) |
| `here` | 4 | (0, 0) |
| `right` | 5 | (1, 0) |
| `bottom-left` | 6 | (-1, 1) |
| `bottom` | 7 | (0, 1) |
| `bottom-right` | 8 | (1, 1) |

The direction code is derived from an offset as `3 * (dy + 1) + (dx + 1)` for components in {-1, 0, 1}. Direction codes are distinct from the values stored in the read-only tile-information registers.

Registers are refreshed from the world snapshot at the beginning of every cycle. All nine observations remain directly available without consuming a sensing event or executing a separate perception instruction. Instructions that read them still pay their normal opcode fees.

**Proposed representation:** One nonnegative safe integer stored as a JavaScript Number encodes tile kind and ground energy: `info = 8 * groundEnergy + kind`, where kind is 0 for empty traversable ground, 1 for a friendly ant (including oneself at HERE), 2 for a hostile ant, 3 for an obstacle, or 4 for outside the board. Obstacles and out-of-bounds observations have zero ground energy. Recover the kind with remainder by 8, then recover energy as `(info - kind) / 8`. This works with floating-point VM division and requires no signed 32-bit bitwise operations. Limit or saturate the reported energy so the encoded value stays within the safe-integer range. Neither marks nor other ants' private state are directly visible. The precise encoding remains to be approved.

### 5.2 Sensing events

There is no global map API or access to other ants' memory. Each ant has a local, read-only sensing queue. The `sense` instruction consumes the oldest event and writes its tile position and integer information into three registers. Sensing is separate from the inbox so observations never displace messages.

**Proposed event semantics:**

- The engine observes tiles within a configurable finite radius and enqueues events when a tile becomes visible or a visible tile's observable properties change.
- Events use absolute tile coordinates, representing the location observed when the event was generated; old events may be stale by the time they are consumed.
- **Proposed refinement:** The third integer uses the same tile-information encoding as the nine neighborhood registers, so both perception mechanisms expose the same local terrain, occupancy, and ground-energy information. Enqueue a new tile observation when either property changes. The encoding is public and documented; it must not reveal other ants' private state.
- New ants receive an initial local observation stream. Events with no remaining entries return coordinates (-1, -1) and info 0.
- Sensing is FIFO, has a configurable capacity, and drops the oldest event on overflow so recent observations are retained. Identical unchanged observations are not repeatedly enqueued.
- Marks are available through `read` on the current tile, not through remote sensing.

A concrete radius, queue capacity, and integer tag/payload layout remain tuning/contract decisions.

### 5.3 Direct messages

`send` targets an adjacent tile and delivers one numeric value to its occupant's inbox, if an ant occupies that tile. **Proposed:** Permit finite JavaScript Numbers, including fractional values; this widens the earlier integer-only message contract if approved. There is no sender-global address, broadcast, mailbox query, or shared colony memory. A message is not inherently trustworthy; hostile ants may send misleading values.

`recv` returns the oldest available message. The inbox is a separate bounded FIFO, with a configurable capacity.

**Proposed:** Delivery occurs at cycle commit; messages cannot be consumed before the next cycle. If a recipient's queue is full, discard the new message. Define a named numeric constant `EMPTY = -2147483648` as the empty-inbox sentinel and reserve that value from valid messages. It is a protocol sentinel, not a VM integer-range limit. Directional sending costs energy even if no ant occupies the target.

### 5.4 Ground messages

`mark` writes a numeric value onto the ant's current tile and `read` retrieves the value there. **Proposed:** Allow finite JavaScript Numbers, including fractional values; this widens the earlier integer-only mark contract if approved. Any ant that reaches that spot can read or overwrite its mark. This allows trails, hints, and misinformation without global communication.

**Proposed:** A tile stores exactly one mark. Marks persist until overwritten, or can be cleared using the reserved empty-mark sentinel `EMPTY`. Reading an unmarked tile returns the sentinel.

## 6. Browser application

### 6.1 Interface

- Main view: an overhead grid displaying obstacles, ant colors by colony, ground energy, and optional mark visualization. Comatose ants must be distinguishable from active ants.
- Match controls: choose two colonies; start, pause, resume, step one global cycle, adjust playback speed, and reset/restart.
- Match status: cycle number, colony populations, and active/comatose counts. Show victory or draw when the match ends.
- A collapsible code editor that does not obstruct the simulation when hidden. Each ant class is an editable source file; users can create, rename, or delete classes and select the initial queen class.
- Built-in preprogrammed colonies are available immediately, and can be copied into editable custom colonies. At least two distinct functioning strategies are supplied.
- Source validation before starting/restarting, with line-level errors. Provide a concise language reference, including constant declarations, floating-point instructions, direction values, instruction count and spawning costs, size-dependent limits, immediate neighborhood registers, and sensing event encoding.

**Proposed implementation choices (graphics delegated by author):** Vanilla HTML, CSS, and JavaScript. Render the grid using the browser's Canvas 2D API; use a plain textarea-based editor and file tabs for the MVP. No third-party graphical or editor library is required. Saving custom colonies in browser-local storage is a small optional enhancement, not an MVP dependency.

### 6.2 Match lifecycle

1. Select or create two colonies, including a starting queen class for each.
2. Assemble all classes and validate configurations. Do not start if there are errors.
3. Generate terrain and resources from the seed, validate a connected set of viable starting positions, and then spawn the opposing queens. If generation fails, show the error instead of beginning the match.
4. Start or step the simulation; observe and pause as desired.
5. Modify source between matches and restart with the modified code. Source changes during a running match must not silently replace an ant's program.
6. Display the match result and permit a restart.

**Approved victory rule (updated by D83–D84):** After the complete global-cycle commit, the only colony with at least one active (positive-energy) ant earns a military victory if the opposing colony has no active ants, even if comatose opponents remain alive on the grid. If neither colony has active ants, the match is a draw. If both remain active at the configured cycle limit, the greater sum of energy held by the colony’s ants earns a resource victory (equal sums draw). An ant revived during that same commit counts as active; individual coma, revival, and combat mechanics do not change. Initial queens are not special victory targets. Pre-stage-20 archived profiles preserve their original draw at the cycle limit.

## 7. Architecture and constraints

- Entirely client-side. No server, account, networked matchmaking, remote execution, or external service is needed.
- Keep the deterministic simulation engine independent of Canvas, editor, and real-time playback.
- Assemble and validate code once per match. An instruction interpreter operates only on private VM state and explicit local interfaces; all world mutations are validated by the simulation engine.
- Separate immutable colony/class definitions, mutable world state, game configuration, VM execution, and rendering.
- Centralize numerical tuning: instruction costs, spawning formula, size-proportional harvest, attack, and deposit coefficients, board dimensions, seeded Perlin map parameters and queen-placement constraints, visibility radius, queue capacities, and maximum match cycles.
- Limit grid dimensions, class memory, program size, and simulation population through validation/configuration as necessary to keep browser execution bounded. No user-authored code may circumvent these limits through host JavaScript.
- A Web Worker for the simulation is an optional later optimization if profiling warrants it, not a requirement for the first implementation.

## 8. MVP acceptance criteria

| ID | Observable acceptance criterion |
|---|---|
| A01 | Open the browser application, choose two built-in colonies, start a match, and observe autonomous behavior. |
| A02 | Define or modify a colony with multiple class files, configure body and memory sizes, and successfully spawn a named class from its program. |
| A03 | A malformed instruction, unknown label/class, or invalid class configuration produces an actionable error and prevents starting the match. |
| A04 | Every active ant attempts at most one instruction per global cycle; no evaluation observes a same-cycle transaction. Registers and memory persist, and the instruction pointer persists unless the ant enters coma. The VM cannot read another ant's memory or access browser APIs. |
| A05 | Each opcode uses its configured energy fee; raising a fee changes energy consumption without altering source programs. |
| A06 | Spawn costs include distinct quadratic charges for memory size and assembled instruction count; offspring receive their configured size in energy, and unaffordable spawns fail. |
| A07 | Movement may reach all nine neighborhood positions (the center is a no-op); movement to another tile and spawning require a traversable destination, obstacles are impassable, and single-tile occupancy holds under competing movement/spawn intents. Harvest, deposit, and combat conserve transferred energy and respect the acting ant's size-dependent transfer limit and all capacities. |
| A08 | Zero-energy ants stop executing and reset the instruction pointer. A deposit onto them can revive them, and their first subsequent instruction is the first instruction of their program. Another attack on an already-comatose ant kills it. |
| A09 | `sense` and `recv` consume separate, local bounded FIFO queues; marks are accessible only on the ant's current tile. Nine read-only neighborhood registers reflect the entire start-of-cycle 3×3 neighborhood without consuming sensing events; attempts to write them are rejected. |
| A10 | Identical initial states, programs, seeds, and settings yield identical state sequences regardless of playback speed or pausing. |
| A11 | The editor can be collapsed and reopened without losing source; pause, resume, step, speed, and restart work as specified. |
| A12 | Matches terminate after the commitment of a cycle when only one colony has active ants (victory), both have none (draw), or the configured cycle limit is reached with both active (greater held energy wins; equal energy draws). |
| A13 | Contested tiles/targets prioritize smaller ants, then younger ants of equal size, regardless of evaluation order. Non-contested ants all execute at the same rate. |
| A14 | A fee, movement, resource transfer, mark, spawn, or message generated by an instruction takes effect only after all active ants have evaluated their instruction. |
| A15 | Seeded Perlin map generation creates both obstacles and positive-energy resources before queen placement. Every queen starts on a distinct traversable tile with an available neighbor and an accessible resource within the configured distance. |
| A16 | All queen starting positions are mutually reachable using the same eight-neighbor traversable movement graph before any queen is spawned. An invalid generated map cannot start a match; identical seeds and generation settings yield identical maps and placements. |
| A17 | Obstacles prevent movement, spawning, and ground-energy deposits. Their presence is available through both immediate neighborhood registers and sensing events. |
| A18 | General-purpose registers and private memory retain fractional JavaScript Number values; division of 1 by 2 yields 0.5 and storing/loading that value preserves it. Numeric values not representable as valid addresses or action operands are rejected. |
| A19 | An ant can move vertically, horizontally, or diagonally to an unoccupied traversable neighbor, even if both orthogonal corner tiles are obstacles. Movement to the current tile is a no-op. Body size does not alter this neighborhood. |
| A20 | For a fixed configuration, adding one executable instruction increases the unrounded program-length charge by k_code * (2n + 1); the final charged energy follows the rounding rule. Adding only labels, comments, or constant declarations does not change the charge. |
| A21 | The assembler resolves explicit numeric constants and enumerated constants without allocating private memory or extra executable instructions; invalid or duplicate definitions produce actionable errors. |
| A22 | The VM evaluates `floor` and `ceil` correctly for positive and negative fractional Numbers, charging their configured instruction-energy costs. |

These are design-stage criteria; no implementation or test results exist yet.

## 9. Scope boundaries

### MVP

Local two-colony competition; a procedurally generated grid with static obstacles, ground-energy resources, and connected queen placements; one VM instruction set; energy-only mechanics; configurable costs and spawn economics (including code length and memory size); compile-time constants and floating-point computation; private memory, sensing, and messages; editable class files; built-in colonies; basic graphical observation and match controls.

### Post-MVP backlog

- Additional terrain types, custom map editors, and map presets.
- Match histories, replay export, colony import/export, and tournament scheduling.
- More sophisticated debugging, per-ant inspection, breakpoints, profiling, and cost overlays.
- Shared colony libraries, competitive ranking, online distribution or matchmaking (only if explicitly authorized later).
- Performance optimizations driven by measurement.

### Non-objectives

No visual realism, physics simulation, health system, separate food inventories, special nest entity, player-controlled units, arbitrary JavaScript controller execution, or repository/implementation work in this specification task.

## 10. Decision record and remaining proposals

| ID | Decision | State |
|---|---|---|
| D01 | Browser-only client-side competition with built-ins and a collapsible colony editor. | Confirmed |
| D02 | Game-specific instruction language with conditional goto and the six set-comparison opcodes. | Confirmed |
| D03 | One instruction per ant per global cycle, persistent execution state except for coma resetting the instruction pointer, and configurable energy costs. | Confirmed; refined by D16 and D18 |
| D04 | Eight fixed general registers plus a variable private numeric memory array. | Confirmed; extended by D17, D21, and D22 |
| D05 | Size is both energy capacity and energy at birth; every ant fits one tile; quadratic memory spawning cost. | Confirmed; extended by D24 |
| D06 | Energy is the sole resource. Harvest refuels directly at commit; deposits may transfer energy; combat steals energy, and subsequent attack on a comatose ant kills it. | Confirmed |
| D07 | Separate FIFO sensing and communication queues; sensing returns tile coordinates and information; local marks and targeted messages. | Confirmed |
| D08 | Queen replaces the stationary nest; class source files define program, size and memory; spawning references one of these classes. | Confirmed |
| D09 | Vanilla JavaScript, Canvas 2D, minimal editor. | Delegated; selected for MVP |
| D10 | No edge wrapping; exact textual operand syntax, finite-number fault semantics and additional self-query and optional math instructions. | Proposed; previous 32-bit word proposal superseded by D21 |
| D11 | Event generation on visibility/property changes, a shared tile encoding for direct registers and queued observations, queue overflow and empty sentinels. | Proposed; refined after D17, D19, D21, and D22 |
| D12 | Exact size-proportional limit formulas, same-age tie-breaker, detailed commit ordering, cost coefficients and failure charges. | Proposed; previous seeded contest priority superseded by D14 |
| D13 | Match starts with one queen per colony and ends when only one colony remains active (positive-energy ant), both are inactive, or the cycle cap is reached. | Confirmed; prior living-ant victory rule superseded by D29 |
| D14 | Contests prioritize smaller body size, then younger ants among equal sizes. Age affects contests only. | Confirmed |
| D15 | Maximum harvest, attack, and deposit transfers scale with the acting ant's body size by configurable factors. | Confirmed |
| D16 | Comatose ants restart at the first instruction when revived. | Confirmed |
| D17 | Each ant has direct read-only tile observation registers, independent of its sensing queue. | Confirmed; original four-register scope superseded by D22 |
| D18 | Evaluate every active ant's instruction against the same cycle snapshot before any energy transaction or world modification is resolved and committed. | Confirmed |
| D19 | Generate a Perlin-noise world containing obstacles and energy resources before spawning queens; all queen positions must be accessible to each other, near resources, and not enclosed by obstacles. | Confirmed |
| D20 | Separate seeded noise fields, connected-component validation, shortest-path resource distances, bounded deterministic regeneration on invalid placement. | Confirmed; movement graph updated by D22; exact retry budget/error handling remain proposed |
| D21 | Writable registers and private memory use JavaScript Number values, including floating-point fractions, rather than 32-bit integers. | Confirmed |
| D22 | Nine directly readable neighborhood tiles, including the current tile, and movement to any of these nine positions. | Confirmed |
| D23 | Direction codes and naming, extending surrounding-tile interactions to eight directions, finite Number validation, and fractional message/mark payloads. | Proposed; diagonal and center behavior superseded by D26 |
| D24 | Spawning cost includes an independently configurable quadratic term in the ant class's executable instruction count, in addition to the memory-size term. | Confirmed |
| D25 | Compile-time constants can be defined by explicit numerical values or enumeration. | Confirmed |
| D26 | Diagonal movement has no corner-clearance restriction; moving to the current tile is a no-op. | Confirmed |
| D27 | Floating-point instruction set includes at least `floor` and `ceil`. | Confirmed |
| D28 | Exact `.const` and `.enum` declaration syntax, assembled instruction counting conventions, and additional `abs`, `sqrt`, `sin`, `cos`, and `atan2` instructions. | Proposed |
| D29 | An all-comatose colony loses at the end of a committed cycle if its opponent remains active; simultaneous inactivity draws. | Confirmed |
| D30 | Apply the approved resource-rich combat tuning with a 64×64 world; retain the base spawn formula, other opcode fees, and unchanged individual ant mechanics. | Confirmed |
| D31 | Four further 16-contestant generations via code/log-informed mutations of the immediately previous three champions; preserve all contestants and match logs, document final champions. | Confirmed |
| D32 | Provide an offline script to automatically tune the champions’ colony-policy parameters to a local maximum; retain the game configuration and historical data. | Confirmed |
| D33 | Deliver final repository with the tuned pilot champions as defaults, all reports and historical data preserved; the pilot remains budget-exhausted rather than a certified local maximum. | Confirmed |
| D34 | Decrease quadratic reproduction coefficients to 0.3 (memory) and 0.005 (code), keep body energy and base fee, add a five-class Federation colony and benchmark against champions. | User-authorized; exact coefficients and strategy delegated |
| D35 | Decrease memory coefficient to 0.03; add Empire, combining previous local policies with meaningful private memory. Preserve all previous profiles, programs and data. | User-authorized; exact coefficient, design and benchmark delegated |

**Before implementation:** approve the proposed defaults, particularly the shared neighborhood/sensing tile encoding, direction codes, numeric validation and payload semantics, constant declaration syntax and additional math instructions, exact commit ordering and target binding, retention of data across coma, map-generation and placement parameters, and unresolved contract details. The victory rule and current numerical tuning were subsequently approved (D29–D30). No Git repository is required for reviewing this document.

## Stage 10 — approved extensions (supersede earlier conflicting clauses)

| ID | Decision |
|---|---|
| D36 | Three maps: Rich Cave (original resource-rich Perlin cave), Desert (sparse obstacles/resources), Maze (connected DFS corridors, medium energy). Keep deterministic seeded generation and queen placement constraints. |
| D37 | Terrain types ground, rock, sand. `build FROM, TO` moves adjacent sand to a distinct initially empty adjacent tile. Fee default 100; body size minimum 2,200. Both configurable. Failed affordable attempts pay. Resolve valid builds larger-first, younger-first, ID ascending, before ordinary intents. No same-cycle chaining. Energy and marks remain attached to coordinates. |
| D38 | Each of nine tiles has two read-only fields, `DIR-energy` and `DIR-tags`. Raw energy is separate from structural tags (ground, friend, enemy, rock, outside, sand). `sense -> rX, rY, rEnergy, rTags` has four outputs; empty is (-1,-1,0,OUTSIDE). |
| D39 | Ant-written ground marks use `mark rV, TTL` with finite lifetime (1–1,200 cycles by default). Fee base + ceil(TTL × 0.04); lifetime and coefficient configurable. `read -> rD` or `read -> rD, rTTL`. Structural tags do not decay. |
| D40 | Modern matches default to 24,000 cycles. Migrate all five playable policies to the new language without changing class size, memory, instruction count or spawn cost; retain archived source and match profiles to preserve reproducibility. |

Exact numerical presets, ordering and semantics are documented in the repository README. The earlier specification above is the archived pre-terrain design.

## Stage 11 — sixth playable colony

| ID | Decision | Status |
|---|---|---|
| D41 | Add Engineers, an Empire-inspired sixth colony, with a Builder that opens paths and creates walls. | User-authorized |
| D42 | Workers prioritize energy transfers to builders and queens (including reproductive governors). | User-authorized |
| D43 | Implement using existing local observations, messages, energy and build instruction; no changes to the world/VM/fees or previous policies. Choose adaptive reproduction and bounded private memory policy details locally. | Delegated implementation |

The precise heuristic and message format are documented in tournament/engineers/README.md. No claim of optimal strategy, global communication, path connectivity after construction, or guaranteed donor delivery is intended.

## Stage 12 — revised split-editor interface (replaces initial UI patch)

| ID | Decision | State |
|---|---|---|
| D44 | Add world camera panning and zooming so the player can focus on any region. | User-authorized |
| D45 | Use a collapsible editor/preview split familiar from browser programming environments, with at least half the desktop width allocated to code. | User-authorized |
| D46 | Clicking an ant pauses the simulation, opens a debugger for that ant, and permits single global-cycle stepping. Show the running source and VM state without changing engine behavior. | User-authorized |
| D47 | Add syntax highlighting in the assembly editor. | User-authorized |
| D48 | Use a 58/42 editor/preview split, 50–1600% zoom relative to fit, pointer-anchored wheel zoom, and read-only match-source snapshots. Keep the selected ant by stable ID; show the next and last attempted instruction, changed state, coma and removal. Preserve pending edits and prevent implicit cycle-zero restarts while inspecting. | Local presentation/interaction choices |

The replacement patch targets the original pre-UI commit, not the earlier patch. The scope is limited to browser presentation, camera, inspection and editor behavior. Engine semantics, colony strategies, archives and defaults are unchanged.


## Stage 13 — free arithmetic, map glyphs and opcode energy statistics

These authorized changes supersede the positive-cost requirement in §3.2 for the specified modern opcodes, and extend the presentation changes in Stage 12.

| ID | Decision | State |
|---|---|---|
| D49 | Default `mov` and numerical arithmetic/scalar math (`add`, `sub`, `mul`, `div`, `mod`, `floor`, `ceil`, `abs`, `sqrt`, `sin`, `cos`, `atan2`) to zero energy. Allow nonnegative integer fees for those modern opcodes. Other instructions, including comparisons, branches and private memory accesses, retain their previous positive default fees. One instruction per active ant per cycle, coma, spawn economics and all other semantics are unchanged. | User-authorized; opcode boundary interpreted literally |
| D50 | Collapse/expand the left editor with < and >, preserving the active tab and pending source. Retain accessible action labels. | User-authorized |
| D51 | Ant glyphs use a single class-independent shape, colony hue, and increasing radius and color intensity based on body size. Preserve coma, inspection and direction indicators independently of class. | User-authorized; logarithmic scaling chosen locally |
| D52 | Stats shows match-cumulative actual opcode fees per colony and combined. Include zero-fee instructions, partial affordability charges, failed attempts, faults and duration charges. Show additional spawn overhead separately; exclude transfers of energy from fee totals. Reset statistics on restart. | User-authorized; fee accounting and per-colony layout chosen locally |
| D53 | Keep legacy and stage 10–12 terrain benchmark configurations, archives and colony sources intact for replay. No retuning or new tournament. | Local compatibility choice |

Acceptance: A05, A11 and A22 plus regression tests for zero-fee execution at one remaining energy, positive fee overrides, per-opcode fee reconciliation, restart resets, class-independent bounded glyph scaling, and preserved archived replays.

**D54 (confirmed):** All configurable opcode base fees have minimum 0, including action and spawn-attempt fees. Defaults and archived profiles remain unchanged. Duration-priced marks and the separate body, memory, and code terms of spawning still apply. This supersedes the positive-fee validation restriction in D49 and §3.2.

**D55 (confirmed):** Additionally default `set-g` and `goto` to zero energy in new matches. Other comparisons and archived configurations retain their prior defaults.

## Stage 14 — solo resource acquisition and all-sand Maze

| ID | Decision | State |
|---|---|---|
| D56 | Retune all six default colony programs for resource acquisition in isolation under the current free-computation fees, seeking fewer self-extinctions and better competitive viability. | User-authorized |
| D57 | Default Maze walls to movable sand (100%); leave Rich Cave, Desert, terrain geometry, food generation, build mechanics and per-map configurability unchanged. | User-authorized; preserve explicit historical replay configuration |
| D58 | Use paired, deterministic solo trajectories with the real engine and one starting queen, ending on genuine extinction or the unchanged 24,000 cycle cap. Measure net ground-energy depletion alongside survival, live population, gross harvest, fees and spawn overhead. Compare both starting sites and all three presets; use equal-weight map fractions for tuning. | Delegated benchmark design |
| D59 | Retain colony IDs, class names, body sizes, archived sources and prior replay data. Allow local program, memory, brood and navigation policy changes; preserve the Engineers' builder and priority-refuel protocol. | Delegated scope/implementation |

Acceptance: six default policy sources compile and execute without faults in the sampled runs; compare original and tuned sources on identical seeded maps with the modern fees and all-sand Maze; measure real construction and verify archived replays; patch applies and tests pass on the original base. A finite sample does not establish a global maximum or guarantee stronger performance against every opponent.

## Stage 15 — free comparisons, random draws and self queries

| ID | Decision | State |
|---|---|---|
| D60 | Default all six comparisons, `rand`, `position` and `energy` to zero energy. Retain every other fee, positive overrides, one instruction per cycle and spawn/action/terrain semantics. | User-authorized, supersedes D55's paid-comparison clause |
| D61 | Retune all six defaults under this exact economy, preserving identities, class/body sizes and Engineers' construction and priority aid. Use paired solo measurements against both the original and stage-14 policies. | User-authorized; benchmark design delegated |
| D62 | Deliver one cumulative patch against the original stage-13 base, including all-sand Maze, and freeze the stage-14 configuration and policy sources for exact archived replay. | User-authorized cumulative delivery; archival compatibility choice |

Acceptance: fee and positive-override tests, no benchmark VM faults, exact energy conservation, editable and embedded assembly equality, stage-14 replay, and fresh paired solo comparison. No guarantee of optimality or superiority in every map or duel.

## Stage 16 — visual movement sensing, eyesight economics, broadcasts and Watchers

| ID | Decision | State |
|---|---|---|
| D63 | Replace tile-event sensing with sightings of successful movements of other ants within the receiver's eyesight square. Return absolute destination coordinates and relative FRIEND/ENEMY tag only. Walls do not obstruct vision; touch remains the existing 3×3 observation. | User-authorized |
| D64 | Add optional class directive `.eyesight N` (default 0, blind); parent pays `20*N³` additional default spawn overhead, configurable as `spawn.eyesightCoeff`. Range is bounded by `sensing.maxRange` (default 8). | User-authorized, local directive/limit choice |
| D65 | Visual messages are broadcast with `send tag`, received using `recv -> rX, rY, rTag` when the receiver sees the sender. Blind ants can transmit but not see/receive. Enemy listeners are permitted. Chemical tags, base opcode fees, spawn body energy and one-instruction-per-cycle are unchanged. | User-authorized; numeric payload/fees retained |
| D66 | Delivery occurs after action commit using committed observer coordinates; movement events use successful destinations, not static presence or births. Newly spawned ants cannot witness preceding actions; comatose observers retain queues. Sense drops oldest event on overflow; inbox drops new message on overflow. Both queues remain independent; no global map, IDs or remote tile energy. Empty sense is (-1,-1,OUTSIDE), empty recv is (-1,-1,EMPTY). | Local implementation choices consistent with prior cycle and queue semantics |
| D67 | Five preexisting non-communicating colonies are unchanged and blind. Migrate Engineers to broadcasts: workers and builders purchase range 1; queen/governor can send while blind, using sender coordinates received by helpers. Recompute brood prices; retain historical profiles and sources. | User-authorized cost migration, implementation delegated |
| D68 | Add Watchers as seventh colony with long-range coordinators that sense enemies and relay food reports; foragers buy eyesight and pursue valid relays when appropriate. Evaluate against the previous six, mirrored seats on all map presets. | User-authorized; policy/search/benchmark decisions delegated |

Acceptance: compiler arity and bounds, cubic parent-paid cost and conserved energy, movement-only events/through walls/next-cycle delivery/no self, broadcast receiver range/hostile listeners, independent queue overflow, working coordinator count and realized relay behavior, exact historical replay, and 72 matched games (six opponents × three maps × two independent seeds × both seats). No guarantee of superiority or proof of optimal policy. Stage-16 patch is incremental on the applied stage-15 tree.

## Stage 17 — action economy and native vector instructions

| ID | Decision | State |
|---|---|---|
| D69 | All seven default queens start with 16,000 energy. Default base fees: move 10, harvest/deposit 5, attack 15, spawn 50, build 30, sense/send/recv/mark 1, load/store 0. Other defaults unchanged. | User-authorized |
| D70 | Add free, single-cycle `dist`, `scale`, `inner`, `vecSum`, `colinear` with the specified register signatures; preserve independent configurable fees. Computation uses the existing numeric representation and atomic snapshot writes. | User-authorized; free fee and numerical semantics delegated |
| D71 | Euclidean distance, componentwise scale/sum, dot product, and inclusive absolute determinant residual for colinearity. Tolerance is finite and nonnegative; zero vectors qualify. Distinct outputs required; input/output aliasing is allowed. Invalid tolerance or nonfinite result faults atomically. | Local numerical interpretation |
| D72 | Implement full starting energy via built-in queen size 16,000, consistent with body size = maximum/initial energy. Thus queen-derived transfer limits and combat size priority also increase. Keep other class sizes, existing transfer coefficients, spawn overhead and mark duration surcharge. Mechanically adjust brood fee thresholds and queen capacity-related constants; no policy search. | Local scope and compatibility choice |
| D73 | Preserve complete stage-16 replay profile and sources; stage-17 energy fees do not alter global instruction timing. Run a small paired solo diagnostic, not a full retune or competition study. | Local verification and archive design |

Acceptance: exact fee schedule, all seven queen starting energies, native vector assembly and atomic execution, runtime error cases, per-opcode fee accounting, archive replay, deterministic paired energy-conserving diagnostics. New vector opcodes speed up compound arithmetic, not world actions; any action cooldown/variable-duration scheduling is a separate design change.

## Stage 18 — native route instructions and sequential colony retuning

| ID | Decision | State |
|---|---|---|
| D74 | Add `dirTo rX1,rY1,rX2,rY2 -> rDir`, `vecSub rX1,rY1,rX2,rY2 -> rDX,rDY` and `clamp rV,rMin,rMax -> rD`. Default zero energy, independently tunable. | User-authorized; register signatures and free defaults follow D70 |
| D75 | Preserve one instruction per ant per cycle, with no variable instruction latency or cooldowns. Preserve stage-17 fee schedule, queen sizes, transfer coefficients, eyesight, map rules and action resolution. | User-authorized |
| D76 | `dirTo` selects the existing 3×3 direction code using component signs from the first point to the second (HERE for identical points); `vecSub` computes first vector minus second with simultaneous writes; clamp uses inclusive bounds and faults on min > max. | Local semantics consistent with prior opcodes |
| D77 | Retune the seven default policies in isolation first, then in versus games. Preserve all colony IDs, roles, class sizes, memory, eyesight and special behaviors. Recompute brood prices for modified code. Freeze stage-17 configurations and sources. | User-authorized; local policy-search constraints |
| D78 | Solo candidate fitness uses equal-weight map net depletion fraction + 0.25 for survival + 0.20 times final energy/(initial ground energy + 16,000); compare six fixed modes (including baseline) per colony on three presets. | Delegated objective; explicitly balances acquisition and persistence |
| D79 | Versus tuning tests three engagement variants against two fixed solo-trained opponents (roster offsets +1/+3), each preset and mirrored seats; select official points (win 1, draw 0.5), then mean final energy share, then gross harvest. | Delegated search design |
| D80 | Report frozen before/after policies on two independent holdout seeds, both seats, three maps, solo and full round-robin. Rank by official points then average per-game final energy share, not by redefining game winners. Add same-colony old-versus-new comparisons and actual attempted-instruction fees/usage, successful actions and exact conservation. Distinguish survival, consumption, and draw-heavy rankings. | Delegated evaluation design |

Acceptance: all three instruction contracts, free single-cycle execution and fee overrides verified; exact golden archive replays; no benchmark faults, accurate measured attempts and energy reconciliation; editable exact default assembly; sequential selection, holdout and direct comparisons. No guarantee of globally optimal programs, higher raw depletion in every map, or decisive verdicts under unchanged match termination.

## Stage 19 — extended cycle limit and per-map round robin

| ID | Decision | State |
|---|---|---|
| D81 | Increase the modern default match cycle cap from 24,000 to 32,000. Keep historical profiles, explicit overrides, official termination rules, fees, timing, roster and maps unchanged. | User-authorized |
| D82 | Run a full seven-colony round robin on Rich Cave, Desert and Maze, using the same two stage-18 holdout seeds and both seat orders. Report official points per map and overall, with mean final energy share as the existing reporting tie-break; compare the exact 24,000-cycle paired schedule. | User-authorized tournament; delegated sample and comparison design |

Acceptance: default cap 32,000 on all presets, archived profiles and source definitions preserved, 252 complete measured games (84/map), exact energy and fee accounting, no VM faults, reproducible results and unchanged earlier decisive outcomes. No policy tuning or game-scoring changes.


## Stage 20 — military and resource victories

| ID | Decision | State |
|---|---|---|
| D83 | Preserve the active-ant elimination rule and call it military victory; at the cap, if both remain active, the colony with greater resources earns a resource victory. No active colony or exact resource tie draws. | User-authorized; supersedes prior cap-as-draw rule |
| D84 | Resources mean total current energy of all ants in the colony, not cumulative harvesting, ground deposits, ant count or territory. Resolve after complete commit, military before resource. New default profile carries victoryMode; completed old profiles retain old results. Report victoryType as military/resource/null for modern results and display it in the UI. | Local interpretation consistent with the user's stated objective and previous energy-dominance analysis |
| D85 | Keep default map, cap, seven programs, instruction fees, action rates and one-instruction cycles unchanged. Rescore exact stage-19 archive and run mirrored controlled passive, 32×32, three-path-step initial separation, wall-free Maze, and 128,000-cycle experiments on the two matched holdout seeds. | User-authorized experiments; diagnostic parameters delegated |

Acceptance: test military precedence, exact ties, extinction, post-commit resources and old-profile replay; show victory type in status and overlay. Run full schedules, record energy conservation and VM faults, compare exact 32k checkpoints for extended games, and distinguish military outcomes from confirmed combat kills. No automatic retuning or default geometry changes.

## Stage 21 — linear programming campaign

The author requested implementation of the calibrated design in
[21-campaign-design.md](21-campaign-design.md), resolving its pending approval.
That design is authoritative for the exact level sequence, fixtures, goals
and non-goals; stage 20 remains authoritative for duel termination and engine
rules. The original calibration archive is retained unchanged.

| ID | Decision | State |
|---|---|---|
| D86 | Thirteen fixed levels, including four solo levels, two Grazer duels and seven tuned opponents. | DECIDIDO — implementation requested |
| D87 | Solo: survive the full cap AND net-deplete at least half of initial ground energy; immediate failure if no active player ant remains. | DECIDIDO — design implemented |
| D88 | Retry resets all world/VM state. A size-16,000 starting queen is mandatory; carry editable source, accept either type of duel victory, preserve clears on revisit. | DECIDIDO — design implemented |
| D89 | Exact archived fixture grids, starts, caps, VM seeds and opponent assembly; unchanged stage-20 economics, action resolution and instruction timing. | DECIDIDO — design implemented |
| D90 | Default campaign with existing editor/debugger/stats, separate sandbox and shared deterministic terminal evaluator, no external model service. | DECIDIDO — design implemented |

Local implementation choices: browser uses a dedicated local-storage key;
terminal stores a versioned JSON progress file and supports read-only trials
of locked levels for development. Official attempts are restricted to
unlocked levels, with a contiguous completed count; the terminal selects
the next level after a new clear, while the browser offers Next. Any runtime
VM fault ends the campaign attempt after that cycle's full commit. The
existing two-slot engine statistics are preserved with an unused team-1
slot in solo play; no opponent ant is spawned. No synchronization between
browser and terminal saves, new dependencies, retuning, or changes to sandbox
physics are part of this stage.

Acceptance: exact thirteen fixtures and calibration references; deterministic
reset, one/two queen starts, validation, exact half-depletion boundary,
extinction, military/resource victories and ties, failure on faults, sequential
progression, source carryover, browser/CLI evaluator parity, previous tests
and historical replays. See stage-21 report for validation limits.
