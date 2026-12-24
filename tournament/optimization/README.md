# Champion parameter optimization

This is a reproducible, resumable **local search**, not a new tournament, new victory rule, or arbitrary program synthesis. The three final guided champions are the starting points. The production engine, 64×64 world, 8000 starting queen energy, 6000 cycles, rates, code/memory cost and victory rules remain fixed. Search only changes parameters of their actual class-program generator. The 38 registered parameters below comprise all currently exposed choices in this generator, including previously fixed but meaningful policy constants. Program length and spawn cost are derived, not independently adjustable; private memory is unused, so stays zero. Register count, tile tags, instruction fees, and map parameters are game rules, not colony parameters.

## Run

From the repository root (Node.js, no dependencies):

```sh
# Full search, no evaluation cap, two maps per opponent, mirrored seats
node tools/optimize-champions.js

# Resume a copy of the bundled pilot with the same training/holdout settings
cp -a tournament/optimization/pilot tournament/optimization/continued
node tools/optimize-champions.js --out=tournament/optimization/continued --maps=1 --holdout-maps=1 --budget=0 --batch=6 --workers=8 --objective=points

# Short new experiment with a fixed budget of 100 new evaluations per root
node tools/optimize-champions.js --out=tournament/optimization/experiment --budget=100

# Optimize one root only (1 = Longstride, 2 = Lancers, 3 = Vanguard)
node tools/optimize-champions.js --champion=2 --out=tournament/optimization/lancers --budget=100

# More robust but much more expensive: all archived original contestants
node tools/optimize-champions.js --out=tournament/optimization/original-panel --panel=original --maps=3
```

Use `--help` to list options. Budget counts new training candidate evaluations per champion per invocation, including the baseline if not cached, not individual matches. Zero is unlimited. A budget of 100 with the default 6 opponents, 2 maps each and mirrored seats can run up to 2400 training matches per root. A full local audit of approximately 100 neighbors is expensive; there may be many improving steps. Use batches and resume when appropriate. Workers defaults to up to 8, and batch defaults to 6 candidates; changing workers/batch can change the sequence of first-improvement decisions but not a given candidate’s score. Budget, workers and batch can change on resume. Changing seed, map count, objective, opponent identities/programs, search neighborhood or implementation requires a new output directory; the checkpoint rejects incomparable evaluations. Do not run two processes writing the same output directory. Checkpoints are atomic per completed batch; interruption may require replaying the currently executing batch.

## Parameter domains and starting values

L = Longstride, H = Shock Lancers, V = Vanguard. Numeric ranges are inclusive; steps are fine/coarse, rounded to 0.001 for fractions. Bearing values are cyclic indices into [NW,N,NE,E,SE,S,SW,W]; all other 7 bearings form the corresponding neighborhood. Boolean flips are exact. Zero disables a scan/cache/pursuit where applicable. Queen bearing is independently tunable, with the historical shared bearing inherited initially.

| Parameter | Meaning | Domain | Steps | L | H | V |
|---|---|---|---|---:|---:|---:|
| `size` | Worker body/starting energy/capacity | 100–7000 | 50 / 400 | 1200 | 2400 | 850 |
| `harvest` | Harvest instructions per noncombat loop | 1–6 | 1 / 2 | 2 | 2 | 2 |
| `threat` | Number of adjacent enemy checks | 0–8 | 1 / 2 | 3 | 3 | 3 |
| `hits` | Guarded attack attempts per detection | 1–5 | 1 / 2 | 2 | 2 | 2 |
| `attackFirst` | Scan enemies before harvesting | false / true | all alternatives | true | true | true |
| `drain` | Energy cached under self before attack | 0–4900 | 25 / 250 | 450 | 950 | 320 |
| `drainTrigger` | Fraction of body required to cache | 0.25–0.95 | 0.025 / 0.1 | 0.75 | 0.75 | 0.75 |
| `food` | Adjacent resource checks | 0–8 | 1 / 2 | 2 | 2 | 1 |
| `foodMin` | Minimum nearby food energy | 0–1400 | 5 / 40 | 20 | 20 | 20 |
| `stay` | Remain on food until fill threshold | false / true | all alternatives | true | true | false |
| `fill` | Fill/donation threshold fraction | 0.25–1 | 0.025 / 0.1 | 0.85 | 0.85 | 0.85 |
| `burst` | Maximum random-bearing movement burst | 1–8 | 1 / 2 | 3 | 3 | 3 |
| `burstHarvest` | Harvest count between burst steps | 0–4 | 1 / 2 | 1 | 1 | 1 |
| `burstStop` | Stop burst after seeing food beneath ant | false / true | all alternatives | true | true | true |
| `randomHere` | Include HERE in random movement | false / true | all alternatives | true | true | true |
| `rotation` | Initial direction of worker scan order | 0–7 | all alternatives | 6 | 6 | 6 |
| `reverse` | Reverse worker scan order | false / true | all alternatives | true | true | true |
| `pursuit` | FIFO sensing events consumed during a move attempt | 0–6 | 1 / 2 | 0 | 0 | 0 |
| `share` | Local donation amount | 0–4900 | 25 / 200 | 0 | 0 | 0 |
| `shareChecks` | Adjacent friend checks for donation | 1–8 | 1 / 2 | 2 | 2 | 2 |
| `queenHarvest` | Queen harvests per loop | 1–6 | 1 / 2 | 2 | 2 | 2 |
| `reserve` | Queen hatch threshold margin above actual spawn cost | 0–7800 | 50 / 500 | 4700 | 4100 | 4800 |
| `qThreat` | Queen adjacent enemy checks | 0–8 | 1 / 2 | 2 | 2 | 2 |
| `qHits` | Queen guarded attack attempts | 1–5 | 1 / 2 | 1 | 1 | 1 |
| `qDrain` | Queen attack cache | 0–5600 | 100 / 500 | 0 | 0 | 0 |
| `qDrainTrigger` | Queen attack cache trigger fraction | 0.25–0.95 | 0.025 / 0.1 | 0.75 | 0.75 | 0.75 |
| `qFood` | Queen adjacent food checks | 0–8 | 1 / 2 | 2 | 3 | 3 |
| `qFoodMin` | Queen nearby food threshold | 0–1400 | 5 / 40 | 40 | 40 | 40 |
| `qStay` | Queen remains on food if below hatch threshold | false / true | all alternatives | true | true | true |
| `qMobile` | Seek new tile after a birth attempt | false / true | all alternatives | true | true | true |
| `qBurst` | Queen fallback movement burst | 1–8 | 1 / 2 | 2 | 1 | 1 |
| `qBurstHarvest` | Queen harvest count between burst steps | 0–4 | 1 / 2 | 1 | 1 | 1 |
| `qBurstStop` | Queen interrupts burst upon encountering food | false / true | all alternatives | true | true | true |
| `qRandomHere` | Include HERE in queen random movement | false / true | all alternatives | true | true | true |
| `qRotation` | Initial orientation of queen scan order | 0–7 | all alternatives | 6 | 6 | 6 |
| `qReverse` | Reverse queen scan order | false / true | all alternatives | true | true | true |
| `birthChecks` | Prechecked birth directions; 0=random spawn | 0–8 | 1 / 2 | 3 | 4 | 3 |
| `birthHere` | Include HERE in random birth only | false / true | all alternatives | true | true | true |

Search rejects a non-compiling policy (maximum 512 instructions per class), an unaffordable queen hatch threshold above 8000, excessive cache/donation above body deposit cap, and caching/donation that could knowingly consume the whole threshold budget (10-energy margin). Cache trigger only active when the cache and threat scan are enabled; donation scan count only active when sharing; burst options only for a multi-step burst; food threshold only when scanning food; random birth HERE only when random birth selected. Disabled branches can be enabled by changing their primary parameter; alternative inactive values whose emitted program is identical need not be tested. The bounds are a deliberate feasible search domain, not universal optima or independent game parameters.

## Fitness and neighborhood

For a fixed training schedule use lexicographic maximization of `[3W+D, W, sum(final own energy − opponent energy), sum(mean own energy − opponent energy), sum(final active count difference), sum(final living count difference)]`. This is the existing tournament ranking without the arbitrary ID tie-break. `--objective=wins` prioritizes W then 3W+D, keeping the other tie-breaks. This can encourage riskier strategies; use a new run folder. No wins are manufactured by scoring a cap draw as a victory.

Default training panel: s4-01, s4-07, s4-02, s3-09 (previous Shock Troops), s4-11 (Royal Patrol, strong energy), g2-13 (historical Vanguard). All candidate policies face **exactly the same maps and both seats** for each opponent; the seed excludes candidate ID and iteration. Holdout panel: g2-14, g2-09, s1-03, s2-08, s3-16, s4-16. Holdout uses a distinct seed namespace and does not participate in acceptance. With a custom training panel that overlaps the holdout, seeds are still disjoint but opponents are not necessarily unseen. Use a separate panel when needed. `--panel=all` faces all 96 archived contestants; `--panel=original` faces all 32 historical candidates; or specify comma-separated IDs.

The optimizer performs batch first-improvement hill climbing. It enumerates legal one-coordinate neighbors; numeric moves use ±fine and ±coarse increments with bounds, plus disabled zero where meaningful; categorical moves check alternatives. `--neighborhood=fine|coarse` narrows the numeric neighborhood; default `both`. Exact emitted class sources are SHA-256 keyed to avoid duplicate games; if two genotypes emit the same program their score can be reused without changing the accepted genotype. Each batch plays complete mirrored matches on the fixed training panel. Accept the best strictly better evaluated neighbor in that batch (or a cached improving neighbor) and restart from that new point. Scores are compared with no random tie-break. The bounded domains and strict increase imply termination in principle. A termination of `local-maximum` certifies only that no admissible single-parameter neighbor in the selected neighborhood has greater measured fixed-panel fitness, and every such distinct neighbor has been scored. It does not guarantee a global optimum, robustness to unseen maps, or absence of jointly beneficial two-parameter changes. `budget-exhausted` means there are remaining untested neighbors, not a proof of convergence.

## Outputs

- `champion-N-state.json`: candidate class source, parameters, scores, all compact per-match records, cached evaluations, accepted moves with parent/new genotype and fitness, exact final audit with checked/total neighbors, holdout records and simulation/optimizer code fingerprint. These are match summaries, not per-cycle traces.
- `champion-N-result.json`: starting/final genes, training/holdout results, status, body-derived costs and program source.
- `summary.json`: results produced by this invocation.
- `champions.json`: combined contender programs written by a three-root run, including each convergence status. After a single-root continuation, rerun with `--champion=all` for an updated combined export.

The offline optimizer does **not** automatically replace game defaults; evaluate holdout before promotion. If satisfied, explicitly embed a three-root output with:

```sh
node tools/embed-champions.js tournament/optimization/run/champions.json
```

The historical tournament logs and 96 archived contestants are not rewritten. The final release test suite expects the immutable pilot selection in `release/champions.json`. Intentionally promoting other defaults requires creating a new release snapshot and updating its tests. A continued search never silently changes the embedded release.

## Recorded pilot (not converged)

Command:

```sh
node tools/optimize-champions.js --out=tournament/optimization/pilot --maps=1 --holdout-maps=1 --budget=12 --batch=4 --workers=8 --objective=points
```

36 evaluated policies (12 per champion, including baselines), 432 actual training games and 72 independently seeded holdout games. One map per opponent, both seats. Accepted changes and scores:

| Root | Changes | Training W–D–L before → after | Training points before → after | Holdout W–D–L before → after | Audited final neighbors |
|---|---|---|---|---|---:|
| Longstride | size 1200→1150; harvest 2→4 | 1–10–1 → 2–10–0 | 13→16 | 1–11–0 → 1–11–0 | 2/106 |
| Lancers | harvest 2→3 | 2–9–1 → 2–10–0 | 15→16 | 0–12–0 → 0–12–0 | 6/102 |
| Vanguard | threat 3→1 | 1–10–1 → 1–10–1 | 13→13 | 0–12–0 → 1–11–0 | 3/92 |

Training cumulative final-energy differences improved from −41194 to +42953, +71090 to +145001, and −55191 to −50906 respectively (Vanguard's points and wins were unchanged: energy broke the tie). Holdout energy difference fell for Longstride (+156081→+121601) and Vanguard (+39899→+36162 despite a win), while Lancers improved (+162741→+191514). This is why training improvement is not enough to promote a champion. The small pilot intentionally did not exhaust any neighborhood and all three are marked `budget-exhausted`. The combined candidate export is a provisional sample, not a certificate. At the time of the pilot the default colonies remained the original three; the subsequent user-authorized final release embeds the pilot variants without claiming convergence. Resume the pilot using the command above with uncapped budget (copy the pilot directory first to preserve the archived run), or start a stronger independent optimization with two or more maps per opponent.

A resume check on a separate copy of Longstride's checkpoint increased the evaluated records from 12 to 13, leaving all 12 previous records exactly intact. The archived pilot itself still has its original 12 per champion.
