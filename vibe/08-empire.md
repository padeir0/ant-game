# Stage 08 — memory-enabled Empire

Base: a331814 (clean). User explicitly requested cheaper memory and a new colony
building on previous champions including Federation, deliberately using memory.
The exact coefficient and colony policy are delegated design choices. No questions
block implementation.

Scope: lower only the default memory coefficient from 0.3 to 0.03; preserve the
previous 0.3 and 0.6 profiles and archived data. Author a legal local-only
five-class controller with meaningful private memory, verify memory is accessed
and affects decisions, benchmark against the playable previous champions and
Federation on common mirrored maps, integrate a fifth option and document
the exact strategy, test outcomes, costs and limitations. Maintain existing
64x64 game and default 6,000-cycle cap; a 24,000-cycle diagnostic is separate.
No VM/engine changes or automatic parameter search. Deliver a verified TAR
containing the repo and all historical and new logs.

File scope: src/config.js, src/colonies.js, new src/empire.js, index.html;
new tools/empire-colony.js, tools/empire-tournament.js, tools/embed-empire.js;
historical specialization tools updated only to use their frozen profile
and expose the observational runner without installing a worker handler
when imported. New tests, existing specialization and UI test updates,
documentation and tournament/empire. No changes to archived match JSON
or previous class programs.
