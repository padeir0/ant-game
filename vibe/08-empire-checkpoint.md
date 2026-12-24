# Stage 08 checkpoint — Empire
Base a331814; stage delivered as a standalone repository with prior history,
including a separate patch for this stage. See spec decision D35, plan,
08-empire.md, 08-empire-report.md and tournament/empire/README.md.

Expected current state: five playable built-ins; Config.DEFAULT memoryCoeff
0.03, Config.SPECIALIZATION 0.3, Config.HISTORICAL 0.6; all other game
parameters unchanged. Original four programs and all archived datasets
preserved. New source generator, embed script, observational tournament
runner and controlled navigation ablation; 60 recorded games.
57/57 automated tests passed. Actual graphical check remains pending.
Open decisions: whether to retain smaller memory coefficient after gameplay
inspection, expand memory algorithms, tune Empire, or change default cycle
limit. No further evolution or parameter optimization is authorized by this
delivery. Do not claim a certified local maximum.
