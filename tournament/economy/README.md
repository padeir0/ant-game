# Stage 17 paired solo economy diagnostic

Seven default policies × three presets × one seed (`economy-check-v1-0`) × seat 0 × two profiles = **42 real-engine runs**, paired on the same terrain and initial ground energy. Each game ends at extinction or 24,000 cycles. Stage 16 uses its exact archived profile and sources; stage 17 uses the new fees, larger queens and mechanical brood/queen threshold migration. No strategy search, no use of the new vector opcodes in current default policies, and no duel benchmark for this stage. One seed and one seat do not establish a general performance estimate.

| Metric (sum over 21 runs per profile) | Stage 16 | Stage 17 |
|---|---:|---:|
| Net ground energy consumed | 6,365,764 | 7,222,773 |
| Survival at end | 21/21 | 6/21 |
| Active ants at end | 1,150 | 22 |
| Successful moves | 1,989,459 | 344,646 |
| Total instruction fees | 4,937,548 | 7,242,617 |
| Spawned ants | 1,645 | 1,163 |
| VM faults | 0 | 0 |

| Preset | Old net | New net | Old surviving colonies | New surviving colonies |
|---|---:|---:|---:|---:|
| Rich Cave | 5,633,590 | 6,895,207 | 7/7 | 5/7 |
| Desert | 230,769 | 162,654 | 7/7 | 0/7 |
| Maze | 501,405 | 164,912 | 7/7 | 1/7 |

Net resource consumption increased 13.5% in aggregate, mainly on Rich Cave; ground resource depletion includes energy spent on actions, not necessarily sustained growth. Survival and mobility worsened materially. The higher prices make the old exploration policies fragile, especially on sparse food maps. This is a warning to retune rather than evidence that this is a competitive improvement. Changes in queens and prices are confounded by design; the data do not isolate which individual fee caused each result.

Both profiles reconcile actual instruction fees and conserve energy exactly. The raw diagnostic contains configurations, per-instruction fees, per-role counts, logs, and time-series snapshots. Reproduce it without altering the stage-16 archive:

```sh
node tools/economy-diagnostic.js --jobs=8
```

Optionally use `--maps=2 --seats=0,1 --out=/tmp/economy-holdout.json` for a larger sample.
