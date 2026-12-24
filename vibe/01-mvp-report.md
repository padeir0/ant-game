# MVP implementation report

Status: implemented; core and simulated-DOM verification passed; actual browser rendering verification pending.

The user approved the specification and explicitly authorized creation of a local Git repository and distribution as a complete TAR instead of a patch against an existing repository. Base: the initial commit contains the design snapshot, initial plan, and .gitignore.

## Implementation

The repository implements the user-authorized MVP as a standalone, no-dependency HTML/CSS/JavaScript application. The original design snapshot remains in vibe/spec.md. The decisions below instantiate the draft proposals for this implementation; they are not claims that every optional detail had a separate explicit approval.

- Classic browser scripts with CommonJS exports for Node testing; direct file opening, no build step.
- Finite JS Number arithmetic; integer memory indices, body sizes, coordinates, ground energy, and transfer amounts. Nonfinite results fault and still charge the opcode fee.
- Class-local .const and .enum declarations; instruction count after assembly; optional abs, sqrt, sin, cos, atan2 and seeded rand instructions included.
- 3×3 tile registers and direction codes; all adjacent interactions use eight neighbors. Diagonal corner cutting is allowed. HERE movement is paid no-op. Numeric message and mark payloads are finite Numbers.
- Snapshot, evaluate, fee/private commit, ordered world action commit. Smaller ant, younger birth cycle, then smaller stable ID. Targets stay fixed as tile coordinates; the current occupant at resolution is affected. Coma preserves private data but resets IP.
- Seeded two-field Perlin generation and eight-neighbor BFS placement. Bounded retries report an error rather than spawn invalid queens. Default tuning is in src/config.js and can be edited in the application.
- One initial queen per colony; final living colony wins, otherwise no active ants or cycle cap yields a draw.
- Two functioning built-ins: small opportunistic Wanderers and larger direct-neighbor-scanning Sentinels.

## Validation

Environment: Node 24.24.0. Commands: node --check src/*.js (checked each file individually); node --test tests/*.test.js. Result: 21 passed, 0 failed. The core tests exercised deterministic worlds for 24 seeds, three reproducible built-in matches with per-cycle energy and occupancy invariants, numeric VM behavior, source errors, order-independent contested movement, communication timing, deposits/harvesting, coma, combat, code/memory spawn cost, and queue behavior. The UI simulated-DOM test exercised start/pause/step, editor collapse, cloning, creating/renaming/deleting files, source validation and rejected restart, settings, reference, and restarting with a changed seed.

Browser launch attempt: Playwright was installed, but /usr/bin/chromium pointed to a missing /usr/lib/chromium/chromium executable, and no alternative browser binary was present. Actual canvas rendering, layout, and direct file navigation remain unverified. No claim of browser visual validation is made. The UI smoke harness is a logic test, not a browser substitute.

## Acceptance

A01–A03: core and simulated-DOM tests demonstrate selected built-in/start, editable class validation and spawning; actual browser verification pending.
A04–A10, A12–A22: covered by core tests of the VM, world generation, and simulation, plus source-level contracts. The simulation checks do not replace a real UI rendering test.
A11: editor collapse and match controls pass simulated-DOM event tests; actual browser verification pending.

## Manual browser checklist

1. Open index.html without a server; confirm canvas displays both queens, obstacles and energy.
2. Start, pause, step, vary speed and restart; confirm cycle counters and ant behavior.
3. Collapse and reopen the editor; duplicate a colony and make a class-code change.
4. Insert an invalid opcode; Validate and Restart must show a diagnostic and reject the match.
5. Restore valid code, apply a changed configuration, restart and play a match to completion.
6. Check layout at narrow and wide window widths.

No dependency install, networked services, online competition, external assets, or additional post-MVP work was performed.
