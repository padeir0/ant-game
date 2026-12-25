# Stage 14 — solo foraging policies

Archived stage-14 policies under their original fee schedule (`Config.SOLO_HISTORICAL`); current policies use the stage-15 fee schedule. The editable assembly sources and metadata live in `colonies/<id>/`. Run `node tools/embed-solo.js` after editing; the standalone browser loads the resulting `src/solo-tuned.js`. Historical source modules are unchanged; `Colonies.preSoloBuiltins()` retrieves the exact pre-stage-14 six; `Colonies.stage14Builtins()` retrieves this archive. See [stage 15](../solo-free/README.md).

## Benchmarks

- `benchmark.json`: 144 genuine solo trajectories, six colonies × three maps × two seeds × two legal starting sites × before/after. Modern fees and 100% sand Maze in both variants.
- `engineer-confirm.json`: 12 extra before/after trajectories on a fresh seed after repairing the initial tuned builder-spawn schedule.
- `duels.json`: 36 mirrored duels against each colony's own previous version, one seed per map; secondary diagnostic, not a cross-colony ranking.
- `training-summary.json`: 228 exploratory trajectories (including 18 baseline runs); raw outcome, role and fee summaries. Draft candidates evolved between phases; discarded candidate source is not retained.
- All production engine rules remain unchanged. The solo harness creates only one queen and overrides the victory check to run until extinction or the cycle cap; no dummy opponent. It asserts energy and fee accounting.

Run from the repository root (Node.js, no dependencies):

```sh
node tools/solo-benchmark.js --maps=2 --seed=solo-holdout-v1 --out=/tmp/solo-replay.json
node tools/solo-benchmark.js --maps=1 --seed=solo-engineer-confirm-v1 --colonies=engineers --out=/tmp/engineer-replay.json
node tools/solo-duels.js --seed=solo-duel-v1-0 --out=/tmp/duel-replay.json
npm test
```

`--jobs=N`, `--types=rich-cave,desert,maze`, `--seats=0,1`, `--cycles=N`, `--variants=before,after` and `--colonies=...` filter/reconfigure solo runs; default limit is 24,000 and the benchmark always uses the modern all-sand Maze. The result includes initial/remaining ground energy, net and gross consumption, survival, surviving roles, visited tiles, peak awake count, per-opcode fees, logs and 4,000-cycle snapshots. File content is deterministic; parallel progress lines may be printed out of order.

Equal-weight mean depletion fraction: 36.64% → 61.49%. Aggregate net removed: 14,172,475 → 19,621,994 (+38.5%). Survivors at the limit: 36/72 → 71/72. No runtime faults. Three of eighteen colony/preset average depletion comparisons regressed (Longstride Maze, Federation and Empire Rich Cave), despite increased live population. The final Engineer variant built 42 sand relocations on the main solo sample, all on Maze. In the 36 matched secondary duels, tuned versions won 25, drew 11 and lost 0. These finite measurements do not certify a maximum or guarantee universal dominance.

**Tuning limitation:** long movement bursts can repeatedly pay for a blocked heading. Move fee share increased substantially and the inferred move success rate fell; more energy is still available in live ants at the end. A fee-efficient obstacle-aware stride is a separate plausible next improvement rather than a proven upgrade.
