# Stage 10 checkpoint — terrain and VM observations

Base revision: 792f03e. Current game: 64×64 Rich Cave by default, plus
Desert and Maze; 24,000-cycle default. Rock and movable sand are distinct.
Build uses two adjacent directions, configurable 100-energy fee and 2,200
minimum body size, largest/youngest/ID order before ordinary intents.
Tile observations expose raw energy and structural tags; sensing uses four
outputs. Ground messages have explicit duration, expire precisely, and
charge a proportional duration fee. All five playable colonies migrated
without changing class size, memory, instruction count or reproduction cost.
Archived configurations and source remain replayable; arbitrary custom
legacy programs need manual migration.

Tests: 72/72 passed, including independent current and historical engine
replays. 60 real mirrored matches across three map presets completed with
zero faults. Results are exploratory (one seed per type); no new build
strategy or map-specific tuning attempted. Browser-like DOM tests pass;
actual graphical validation unavailable because the Chromium executable is
missing. See [terrain benchmark](../tournament/terrain/README.md) and
decisions D36–D40 in the specification.
