# Ant Game — MVP implementation plan
Scope: user approved the specification and explicitly authorized creation of this local repository and delivery as a TAR archive.

1. Assemble class programs, validate tuning configuration, define the bounded VM.
2. Implement seeded Perlin map generation, connected placement and deterministic two-phase simulation.
3. Implement built-in strategies, standalone browser UI, editable class files and reference.
4. Test language, map, simulation, and browser interaction; report results and package the verified repository.

Decisions: use browser-compatible classic JavaScript modules (IIFE/CommonJS dual export) so index.html can be opened directly from disk. No runtime dependencies, build step, backend, or arbitrary JS execution. Use the specification's proposed defaults for the MVP; record actual choices in README and the implementation report. Node's built-in test runner is for development only.
