# Ant Game — MVP implementation plan
Scope: user approved the specification and explicitly authorized creation of this local repository and delivery as a TAR archive.

1. Assemble class programs, validate tuning configuration, define the bounded VM.
2. Implement seeded Perlin map generation, connected placement and deterministic two-phase simulation.
3. Implement built-in strategies, standalone browser UI, editable class files and reference.
4. Test language, map, simulation, and browser interaction; report results and package the verified repository.

Decisions: use browser-compatible classic JavaScript modules (IIFE/CommonJS dual export) so index.html can be opened directly from disk. No runtime dependencies, build step, backend, or arbitrary JS execution. Use the specification's proposed defaults for the MVP; record actual choices in README and the implementation report. Node's built-in test runner is for development only.

## Current state
All four planned implementation stages completed. Core tests and simulated-DOM UI smoke passed (21/21). Browser rendering validation remains pending due to the missing executable. See 01-mvp-report.md and 01-mvp-checkpoint.md. The user's requested delivery is an archive containing the initialized repository, not a patch to an external repository.

## Authorized extension: evolutionary tournament
Completed two mirrored 16-colony tournaments (480 matches total), selected the top three generation-two candidates using declared tie-breaks, and embedded them as default colonies. All matches were official draws. See tournament/README.md and 02-tournament-report.md for the outcomes and reproducible workflow. Core engine unchanged; 25 tests passed. Actual browser rendering remains pending.
