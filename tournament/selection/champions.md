# Final guided-selection champions

Historical report: these are the pre-optimization guided champions. The current default programs are their tuned pilot descendants; see [final release report](../../FINAL-REPORT.md).

Four generations of sixteen new colonies, each descended from one of the three highest-ranked competitors in the previous cohort. The final tournament is the fourth 240-match mirrored round robin; the independent benchmark is not used to alter its ranking. Engine, 64×64 world, 6000-cycle limit, 8000-energy initial queens and scoring unchanged.

| Rank | Colony | Round 4 W–D–L | Points | 82-match benchmark W–D–L |
|---:|---|---:|---:|---:|
| 1 | Predator Longstride (s4-01) | 3–27–0 | 36 | 9–72–1 |
| 2 | Shock Lancers (s4-07) | 1–29–0 | 32 | 8–74–0 |
| 3 | Predator Vanguard (s4-02) | 1–29–0 | 32 | 12–70–0 |

Shock Lancers outranks Predator Vanguard on round-four cumulative final energy difference (+206054 versus −79389). Vanguard won the most independent benchmark games, while Lancers had the strongest mean final energy advantage. Longstride is the tournament champion, not an undisputed overall winner.

## Shared tactical architecture

The queens and workers use eight general-purpose registers, no private memory, no messages and no global coordinates. They examine immediate neighborhood registers. Each queen harvests twice, checks two adjacent directions for enemies, and hatches when current energy reaches the worker's full spawn cost plus its reserve. A spawn direction is checked by the low three-bit tile tag before paying for it; a same-cycle contest can still prevent the birth. Below the threshold, the queen harvests while its current tile has food; otherwise it checks nearby food and wanders. After a birth it seeks a new tile. The reserve is a hatch threshold margin, not inviolable energy: ordinary actions, combat and starvation can still exhaust it.

All three use the same three-direction worker defense order: bottom-left, bottom, bottom-right. They scan before harvesting. A successful enemy check leads to an attack routine that, if energy is at least floor(75% of body size), deposits a fixed cache beneath the attacking ant, then rechecks the enemy tag. This creates energy storage headroom so an attack can steal a meaningful amount. A second attack also checks the enemy tag first. Other ants may move between checking and committing; no guarantee of enemy-only attacks exists. If the enemy left, ordinary harvesting can recover the cache, although other ants may also take it.

On the noncombat path, workers harvest twice, then select nearby food (an energy-rich, empty tile). If they find none in the tested directions, they select one random bearing and try up to three movements in that bearing, harvesting between attempts; if remaining food is detected after an intermediate harvest, they return to the main policy. This produces farther exploration than an independent random step each loop. A HERE choice is a paid no-op, and blocked terrain can foil multiple consecutive moves.

| Parameter | Longstride | Lancers | Vanguard |
|---|---:|---:|---:|
| Worker body / energy capacity | 1200 | 2400 | 850 |
| Worker instructions | 93 | 93 | 81 |
| Worker spawn cost | 1392 | 2592 | 1005 |
| Worker harvest cap | 360 | 720 | 255 |
| Worker attack cap | 780 | 1560 | 552 |
| Cache deposited on high-energy attack | 450 | 950 | 320 |
| Queen reserve | 4700 | 4100 | 4800 |
| Queen hatch threshold | 6092 | 6692 | 5805 |
| Checked birth directions | 3 | 4 | 3 |
| Worker food-search directions | 2 | 2 | 1 |
| Queen food-search directions | 2 | 3 | 3 |
| Queen maximum fallback travel burst | 2 | 1 | 1 |
| Worker stay-and-fill threshold | 85% | 85% | disabled |

Spawn cost includes the base spawn fee and quadratic instruction overhead. Caps are floor(body × transfer factor). Birth thresholds are as implemented in each queen program. All three use local food threshold 20 for workers and 40 for queens; because tile encoding is 8E + tag and the check is strict greater-than followed by empty-tile validation, a selected empty tile must contain strictly more than those thresholds.

## 1. Predator Longstride — balanced raiding and mobility

**Lineage:** g1-13 → g2-14 → s1-04 → s2-12 → s3-12 → s4-01.

This branch began with Apex's compact, cheap workers. The Raider and Refit mutations increased body and queen reserve, then Fast Predator introduced attack-first and a pre-attack cache. Longstride expands the fallback movement burst to three steps, reduces threat checks from four to three, increases the worker body to 1200 and the cache to 450, and lets the queen travel up to two steps per fallback burst. Its workers exploit food until reaching 1020 energy before moving. It is the balanced option: neither the cheapest nor the heaviest worker, and it combines exploration, resource collection and meaningful attacks.

Round four: three wins against Predator Rescue (s4-05, 3764 cycles), Predator High Guard (s4-06, 3839), and Shock Medium (s4-08, 5133), 27 draws, zero losses. Queen awake in 29/30 games, mean 13.5 active workers at finish, mean 17008 total remaining energy. Births succeeded 815/833 attempts; mean enemy energy stolen was 15439 per match (queen and workers combined).

**Failure case:** its only holdout loss was to Heavy Shock Troops (s3-09), cycle 5393, seed `ant-guided-holdout-v1|s4-01|s3-09`, with Longstride in the second seat. Neither team attacked. Longstride's queen moved successfully only 10 times in 420 attempts, its seven workers were all inactive by cycle 3000, and the queen then exhausted her energy. The opponent finished with 18 active ants and 38754 energy. This is evidence that obstacle/occupancy congestion and failed navigation still matter far more than maximum attack capacity on some maps.

Source: [queen.ant](contestants/s4-01/queen.ant), [worker.ant](contestants/s4-01/worker.ant), [metadata](contestants/s4-01/colony.json).

## 2. Shock Lancers — heavy endurance and high theft capacity

**Lineage:** g1-13 → g2-14 → s1-04 → s2-13 → s3-09 → s4-07. The guided branch is Apex Raider → Raider Heavy → Heavy Shock Troops → Shock Lancers.

Lancers invests heavily in each ant: 2400 energy capacity, twice Longstride's. Its worker can harvest 720 energy, steal up to 1560, and cache 950 before striking. A 2040-energy stay threshold permits longer foraging runs; the 2592 spawn investment and 6692 hatch threshold mean fewer workers. The queen searches three food directions and checks four birth directions. Three-step fallback worker travel makes the heavy bodies more useful for exploration. They lose contested actions to smaller ants when other rules are equal.

Round four: one win over Conservative Relay (s4-13, 4253 cycles), 29 draws, zero losses. Queen awake in 28/30 games, mean 9.0 active workers at finish, and mean 22039 total remaining energy. Births succeeded 321/323; mean enemy energy stolen was 10012. It had the largest mean energy advantage of the finalists in the benchmark (+21068), and no loss in all 82 benchmark games. Use it as the durable, energy-efficient heavyweight opponent rather than assume its greater single-attack capacity means more official wins.

Source: [queen.ant](contestants/s4-07/queen.ant), [worker.ant](contestants/s4-07/worker.ant), [metadata](contestants/s4-07/colony.json).

## 3. Predator Vanguard — inexpensive, rapidly expanding raiders

**Lineage:** g1-13 → g2-14 → s1-04 → s2-12 → s3-12 → s4-02. Same guided branch as Longstride through Refit Fast Predator.

Vanguard uses an 850-energy worker and a shorter 81-instruction program. The spawn cost is 1005, and its queen hatches above 5805 while checking three nearby destinations. The worker checks only one food direction and does not wait to fill; it attacks before harvesting, can cache 320 at high charge, and travels up to three tiles in a straight random bearing between main loops. Smaller bodies win contests against either other champion, and more children can be produced with the same queen investment. The trade-off is less individual endurance and storage.

Round four: one win over Predator Rescue (s4-05, 5555 cycles), 29 draws, zero losses. Queen awake in 29/30 games, mean 11.4 active workers at finish and 11427 total remaining energy. Births succeeded 827/840; mean enemy energy stolen 9425. Its cumulative energy difference was negative in its final cohort, but it earned enough official wins to place third. It scored the most benchmark wins (12/82), including one against historical champion g2-09 (Nimbus), with no benchmark losses.

Source: [queen.ant](contestants/s4-02/queen.ant), [worker.ant](contestants/s4-02/worker.ant), [metadata](contestants/s4-02/colony.json).

## Independent benchmark and interpretation

| Colony | Against all 32 historical entrants (64 games) | Against 9 prior guided champions (18 games) | Mean final energy advantage, all 82 |
|---|---|---|---:|
| Longstride | 8–56–0 | 1–16–1 | +15456 |
| Lancers | 7–57–0 | 1–17–0 | +21068 |
| Vanguard | 10–54–0 | 2–16–0 | +8103 |

All three together: 25 wins, 167 draws, no losses against the historical field; 29 wins, 216 draws, one loss across the entire 246-test benchmark. Against the three immediate historical champions specifically, the final three recorded 1 win and 17 draws, no losses. This supports improvement relative to the original field but not universal superiority. The maps are freshly seeded per pair with mirrored seats, not a common fixed map set across all contestants. Results depend on terrain, opponent, and the established victory definition. In the fourth cohort, 234 of 240 games drew; most colonies survive until the 6000-cycle cap, and this selection protocol cannot distinguish all strong policies by official wins alone. It does not optimize a different victory rule or claim that a draw is a win.

Data: [final tournament](generation-4.json), [benchmark](benchmark.json), [mutation decision log](selection-log.md), [all contestant sources](contestants.json).
