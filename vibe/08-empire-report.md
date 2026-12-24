# Stage 08 report — Empire
Status: completed with graphical browser verification pending. Base: a331814
(main, clean). User authorized cheaper memory and a smarter memory-enabled
colony. Exact cost 0.03 and design delegated; unchanged engine and world.

## Evidence

- Baseline: npm test, 49/49 passed, Node v24.24.0.
- After: npm test, 57/57 passed. Tests exercise private navigation causing
  different actions at the same position, memory-based emergency births,
  exact exported scripts, cost-matched ablation, archived data, outcomes,
  actual engine replay and DOM selection of Empire.
- 60 recorded fault-free matches in tournament/empire. The official 32-game
  holdout: 32 draws, +25,457.50 mean final energy; extended 16-game
  diagnostic: 13 wins, 3 draws, no losses. Federation 2–2–0 in extended.
  Cost-matched navigation ablation vs Federation: 2–2–0, +4,257.50 vs
  Empire +10,757.50 mean end energy. Small sample, not proof of universal
  benefit. Full [strategy, class sources, results and reproducibility](../tournament/empire/README.md).
- Earlier programs and tournament data preserved; archived profile routing
  is explicit. Source engine, world, assembler, and VM unchanged.
- Existing Chromium wrapper fails because /usr/lib/chromium/chromium is
  absent. Simulated DOM smoke is not a visual browser test.
- Scope: not a new tournament ranking or optimizer convergence; ordinary
  maxCycles stays 6000. Older champion optimizer remains historical.

## Manual check
Open index.html, select Empire in either dropdown, inspect its five class
files, step/start a match, verify editable duplication and Settings with
memoryCoeff 0.03. Node is development-only. No external dependencies.
