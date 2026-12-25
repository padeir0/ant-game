# Stage 12 — revised split-editor, camera and debugger

Base: d8d66057cb922c1fec35b0dd08ff10e3203f5cb7 (main; original repository).
Authority: current user request and spec §6, D44–D48. Replaces the earlier fixed-interface patch rather than applying on top of it.

Scope: split workspace with a collapsible left code editor, fixed map preview with camera, editor syntax highlighting, and ant debugger using existing global cycle stepping. Preserve match controls, validation, settings, statistics, all six colonies and engine behavior. No new dependency, gameplay rules, compiler semantics, archive changes or online service.

Files: index.html, style.css, src/app.js, new src/ui.js, tests/ui-smoke.test.js, new tests/ui.test.js, README.md, vibe/spec.md, vibe/plan.md, this briefing. The UI reads engine state without mutating or reevaluating it; ant selection is by ID and running source is captured at successful match creation.

Acceptance:
- Desktop code pane occupies 58% of available workspace; hide/reopen preserves the selected tab and source.
- Map pan, pointer-centered zoom, Fit and inverse coordinate hit testing work without advancing the simulation.
- Clicking an occupied tile pauses and opens the running class's source and VM state. Step advances exactly one global cycle; next/previous instruction markers and state update. Selection survives movement/ coma and accurately reports removal.
- Highlight syntax non-destructively, including directives, opcodes, registers, labels, constants, numbers, comments and escaped arbitrary text. Preserve native textarea editing and scroll synchronization.
- Baseline and final test suite plus patch applicability on independent clean clone. Actual browser layout check if available.
