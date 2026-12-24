# Ant Game — final repository release

> Historical stage 06 release. The current playable version adds Federation and cheaper spawning; see [stage 07 report](tournament/specialization/README.md). The original profile, sources and scores below remain preserved.

This release includes the standalone browser game, complete Git history, documentation, all historical tournament and guided selection records, all contestant source files, the 38-parameter optimizer, its pilot checkpoints, and the three tuned pilot policies selected by the user as defaults. No engine, VM, map generation, match configuration or scoring changes were made for this release.

## Current defaults

| Colony (original rank retained) | Accepted parameter changes | Training W–D–L before → after | Holdout W–D–L before → after |
|---|---|---|---|
| 1. Predator Longstride (S4-01) [Tuned] | Worker capacity 1200→1150; harvest cadence 2→4 | 1–10–1 → 2–10–0 | 1–11–0 → 1–11–0 |
| 2. Shock Lancers (S4-07) [Tuned] | Harvest cadence 2→3 | 2–9–1 → 2–10–0 | 0–12–0 → 0–12–0 |
| 3. Predator Vanguard (S4-02) [Tuned] | Threat scan breadth 3→1 | 1–10–1 → 1–10–1 | 0–12–0 → 1–11–0 |

Vanguard's training score improved on energy differential rather than official points. These are provisional best-found policies, not certified local maxima: the final audited neighborhood counts were 2/106, 6/102 and 3/92, respectively. The initial ordering is inherited from the guided tournament; the small optimizer pilot was not a new round robin and cannot establish a new ranking. Training maps are fixed, holdout uses fresh seeds and opponents, and both seats were played. The 504 pilot matches do not prove universal superiority: holdout energy differential decreased for Longstride and Vanguard even though their holdout W–D–L did not deteriorate. No additional optimization or tournament was conducted for this final packaging request.

The immutable release programs, metadata and exact pilot scores are stored in [tournament/optimization/release/](tournament/optimization/release/). The original guided strategies remain in [tournament/selection/champions.json](tournament/selection/champions.json). The optimization pilot checkpoint remains unchanged and can be copied into a fresh working folder for continuation. An unrestricted optimizer run may take substantial time.

## Play and reproduce

Extract the TAR and open index.html. No dependencies or server required. With Node.js, run npm test to validate all 44 tests, npm run optimize -- --help for the search interface, or node tools/embed-champions.js to regenerate the release defaults from their immutable snapshot. To revert to the guided tournament winners, explicitly pass tournament/selection/champions.json to the embed script; updating the release snapshot/tests is a separate decision.

## Complete report index

| Stage | Documents and data |
|---|---|
| Specification and implementation | [specification](vibe/spec.md), [plan](vibe/plan.md), [MVP report](vibe/01-mvp-report.md), [checkpoint](vibe/01-mvp-checkpoint.md) |
| Original 480-match tournament | [report](vibe/02-tournament-report.md), [results and reproducibility](tournament/README.md) |
| Controlled 480-match tuned replay | [report](vibe/03-tuning-replay-report.md), [standings and source](tournament/tuned/README.md) |
| Four guided generations: 960 matches + 246 holdout | [briefing](vibe/04-guided-selection.md), [report](vibe/04-guided-selection-report.md), [checkpoint](vibe/04-guided-selection-checkpoint.md), [standings](tournament/selection/README.md), [mutation decisions](tournament/selection/selection-log.md), [champion strategies](tournament/selection/champions.md), [96 contestant index](tournament/selection/contestants.json) |
| Automatic parameter optimization: 432 training + 72 holdout games | [briefing](vibe/05-parameter-optimization.md), [report](vibe/05-parameter-optimization-report.md), [checkpoint](vibe/05-parameter-optimization-checkpoint.md), [all 38 parameters and usage](tournament/optimization/README.md), [pilot summary](tournament/optimization/pilot/summary.json) |
| Final release | This report, [release programs](tournament/optimization/release/champions.json), [release scores](tournament/optimization/release/summary.json), [release checkpoint](vibe/06-final-release-checkpoint.md) |

There are 2,670 recorded match results across the original, tuned replay, guided selection, guided benchmark and optimizer pilot datasets. The 96 original/guided contestants are preserved individually, and the 36 optimization training evaluations are retained with their sources and match results in the pilot checkpoints. Historical results are not a new comparison of the release variants.

## Verification and limitations

All 44 automated tests passed using Node v24.24.0. Tests include the production simulator, historical tournament and candidate integrity, optimizer legality and scoring, deterministic replay, release program reproduction, exact embedded defaults, and simulated DOM interface wiring. Actual graphical browser verification remains pending (earlier browser executable unavailable). The game is client-side only and the historical 64×64 configuration remains unchanged. The prior reports describe their defaults at the time of those stages; this release report records the current state.
