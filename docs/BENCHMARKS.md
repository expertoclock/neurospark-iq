# Benchmarks

These are real, small-sample measurements from the local Docker stack. They are not a
controlled hardware benchmark and should be re-run on the target host.

## 2026-12-06 — `lfm3:1.7b`, CPU-only container

- Command: `make bench-llm`
- Model: `lfm3:1.7b` (1.1 GB, q4_K_M)
- Container limit: 1.6 CPU, 2500 MB
- Ollama: `0.40.21`
- Options: `think:false`, `num_ctx=4096`, `num_thread=2`, `num_predict=120`,
  `temperature=0.1`, `top_k=50`, `repeat_penalty=1.1`
- Prompt: one short sentence about visual thinking.

| Metric                      |                Value |
| --------------------------- | -------------------: |
| Time to first token         |             2,833 ms |
| Total time                  |             5,094 ms |
| Eval tokens                 |                   23 |
| Eval duration               |             2,268 ms |
| Throughput                  |           10.1 tok/s |
| Container memory after load | ~1.30 GiB / 2.44 GiB |

Response:

> Visual thinking involves interpreting and analyzing information through imagery, often using
> mental images or diagrams to understand concepts more effectively.

`think:false` suppressed the reasoning trace through the API. The interactive `ollama run` CLI
without that flag did emit a reasoning block before the answer.

## What this means for Phase 3

At ~10 tok/s, a 450-token report takes roughly **45 seconds**, not 25. The 25-second budget from
the brief would allow only ~220 output tokens before the fallback fires.

Phase 3 should choose one of these explicitly:

1. **Concise reports + 25s timeout:** cap the structured report around 180–220 tokens. This
   keeps the brief’s latency target but reduces detail.
2. **Full reports + 45–60s timeout:** keep 400–450 tokens and show a streaming progress state.
   Hints can stay at a shorter 20–25s budget.
3. **Faster model swap:** benchmark `qwen3.5:0.8b` for the report path and compare JSON validity
   and quality.

The recommendation is option 2 for the Standard/Deep report, with a first-token timeout of 10s
and a total server budget of 45s. The deterministic template remains the fallback at every
stage.

## How to reproduce

```bash
make up
make bench-llm
```

For a clean comparison, stop other CPU-heavy work and run the command three times. The first
run includes model load; later runs reflect a warm model.
