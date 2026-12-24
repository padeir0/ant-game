# Stage 09 — five-colony round robin
User requested all colonies against all colonies and reports. Scope is the
five currently playable built-ins (not 96 historical contestants, ablations
or self-matches). Base eb4fc6b. 8 fresh common maps × 10 unordered pairings ×
2 seats = 160 unique trajectories by pairing/map/seat, observed at the
standard 6,000 and extended 24,000 cycle limits. The two horizon results are
paired, not 320 independent matches. Both horizons use the exact current
configuration aside from maxCycles. Prior engine, UI, VM, programs and
historical results unchanged. Default cycle limit remains 6,000.
The report includes overall standings, matrices, class metrics, economy,
seat/map results, sensitivity to map selection and all logs, CSV and sources.
See [round-robin](../tournament/round-robin/README.md).

Validation: 61 automated tests passed (57 previous, 4 new): exact
schedule/standings, outcome invariants, role accounting, snapshots,
independent standard engine replays of all ten pairings and one independent
extended replay. New reporting files and scripts only, no runtime changes.
No new browser check was needed for this offline tournament.
