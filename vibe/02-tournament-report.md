# Evolutionary tournament — extension report

Authorized scope: create sixteen slightly different colonies, run a tournament, select the top three, produce sixteen mutations from them, run a second tournament, embed the final top three as defaults. This is a user-authorized extension after the MVP. The core engine and game rules are unchanged.

## Method and outcome

Used the configured default world and game mechanics. Matched each of the 16 contestants against all other 15 in both mirrored seats on a seed matched within the pairing: 240 games per generation and 480 games overall. Equal initial queen size and energy of 8,000; 6,000 cycle limit. Ranking was predeclared as official points (3/1/0), wins, final energy difference, mean-cycle energy difference, active ants, population, ID.

Every game in both rounds was an official draw. The first top three were G1-15 (+15,986 cumulative final energy difference), G1-13 (+12,095), and G1-14 (+4,734). Their sixteen distinct mutations played a second complete mirrored round robin. The final top three were G2-09 (+7,686), G2-02 (+5,999), G2-04 (+5,159).

The second generation's exact top three class files are embedded as Apex, Vanguard and Nimbus in src/champions.js, with origin IDs and parent/genes retained. These constitute the default colony selector. Former built-in controllers are retained via legacyBuiltins() but not offered as defaults.

## Deliverables and tests

- tools/tournament.js generates both cohorts, runs the real VM and engine, scores and ranks, mutates, and writes raw records.
- tools/embed-champions.js generates the browser/CommonJS champion module from tournament/champions.json.
- tournament/README.md includes complete standings and methodology; both generation JSONs preserve all candidate programs and all match results.
- tournament/summary.json and champions.json record the ranking and selected programs.
- tests/tournament.test.js checks both complete mirrored schedules, valid unique programs, reproducible top-three lineage and mutation, exact default code, and one exact replay.
- npm test: 25 passed, 0 failed (includes the 21 previous tests, one adjusted for three built-ins).
- Actual browser rendering remains unverified because the prior browser executable is unavailable; simulated-DOM event testing still passes.

## Limitation

The exercise compares energy-retention fitness within this selected cohort. It produced no decisive elimination wins and does not establish absolute superiority over the parent generation or the old defaults. No match outcomes were modified. To get more decisive results in later tournaments, consider an explicit secondary win condition for remaining active ants or energy rather than changing the rules silently.
