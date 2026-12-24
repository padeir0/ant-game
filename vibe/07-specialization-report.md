# Stage 07 — specialization and spawn economics

User authorization: reduce worker creation coefficients, author a colony
with scouts, defenders and sub-queens in addition to queen and workers,
test it against the champions.

Implementation: Config.DEFAULT has memoryCoeff=0.3 and codeCoeff=0.005;
Config.HISTORICAL preserves 0.6 and 0.018. The engine, VM, terrain,
body-energy coefficient and base fee are unchanged. All historical logs,
programs and pilot artifacts are retained. Current champs have only
cost-dependent queen thresholds recalibrated. Federation is a fourth
playable default, with five distinct source files and local policies.

Experiment: 12 pilot games, 48 holdout games against recalibrated champions,
48 literal controls, and 48 extended diagnostic games. No runtime faults.
The standard benchmark gave 48 draws and +30,677.46 mean final energy;
the extended diagnostic gave 15 wins, 33 draws and no losses. The standard
6,000-cycle limit remains. Full strategy, class metrics, seed/seat schedules,
costs, outcomes and reproduction commands: [specialization report](../tournament/specialization/README.md).

Validation: all 49 automated tests, including a replay of a recorded
specialization match in the production simulation, role accounting,
exact exported sources and simulated-DOM selection of Federation.
Actual browser rendering remains unverified. Prior optimizer still uses
the historical profile; resume its old code fingerprint at efa2a1e.
