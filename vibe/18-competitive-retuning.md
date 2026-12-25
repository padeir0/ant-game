# Stage 18 — navigation primitives and sequential retuning

Base: exact stage-17 economy patch (SHA-256 `9b6252960888cbf01489e88cd179824adc070b73945951392d98f54e89db915e`) applied after stage 16. Decisions D74–D80. No variable latency. The new instructions use register inputs and execute in one cycle; archived profiles reject opcodes not present in their instruction sets.

Scope: configuration, assembler/VM, editor reference, editable retuned assembly, immutable archive sources, deterministic benchmark/selection/report tools and tests. Preserve role families, sizes, memory, eyesight, action fees and rules. Candidate selection uses only training seeds; holdout seeds do not affect selection. See tournament/competitive/README.md for full reproduction and limitations. Author application pending.
