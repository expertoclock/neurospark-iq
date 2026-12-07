# Local AI coach

The v1 AI layer produces one optional artifact: a short **coach note** on a completed result.
The deterministic engine still owns selection, timing, correctness, and scoring. The model only
turns already-computed scores into a structured reflection.

## What is implemented

- A `POST /api/attempts/:id/report` route for the signed, owned, completed attempt.
- A strict Zod report schema and a deterministic template fallback.
- A FIFO, single-concurrency in-memory queue with a 40-second task budget.
- `streamText` + `Output.object` with the `ai-sdk-ollama` provider.
- `useObject` on the result page; the report card is opt-in, not automatic.
- Pino request logs and `ai_events` telemetry without prompts, nicknames, answer keys, or scores
  beyond the structured attempt fields.

## Model and provider settings

Default model: `lfm3:1.7b` through Ollama.

```text
think: false
structuredOutputs: true
num_ctx: 2048
num_thread: 2
num_predict: 320
temperature: 0.3
top_k: 20
repeat_penalty: 1.1
```

The endpoint is `OLLAMA_BASE_URL`; the model is `LLM_MODEL`; `LLM_ENABLED=false` forces the
template. There is no client-supplied model URL.

## Prompt data

The prompt receives only structured assessment fields:

- mode, age bracket, full-scale IQ, percentile, tier, validity level
- domain code/label, experimental index, percentile
- answered/correct totals, demo-norm flag

It never receives a nickname, avatar, free-form text, item payload, answer key, solution trace,
raw response, duration, norm version, domain item counts, or domain confidence intervals. θ/SE are
also omitted to discourage the model from editorializing about confidence; the result UI still
shows them.

## Report schema

The model returns only content fields:

```text
summary    1–600 chars
strengths  1–3 items, each 1–160 chars
focus      1–240 chars
practice   1–240 chars
tone       encouraging | neutral | playful
```

The server adds a deterministic tier-based headline, `source`, and the exact demo disclaimer. The
client renders text fields only, never HTML.

## Safety checks

- A deterministic language guard rejects model content containing diagnosis, clinical, guarantee,
  cure, disorder, deficit, treatment, or high/low-confidence claims. Rejected content falls back
  to the template.
- A numeric guard rejects any number outside the supplied score set (with display-rounded
  percentiles allowed), so the model cannot invent or alter an index or percentile.
- The model is told to treat the JSON as data, not instructions; there is no user-authored text in
  the prompt.
- The output schema has length caps and enums.
- The report never changes a score, validity, or leaderboard entry.

## Queue and fallback

```text
request
  ├─ origin/cookie/ownership/completed check
  ├─ soft rate limit (10/hour/profile)
  ├─ LLM disabled, rate-limited, or queue full → template
  ├─ queue (FIFO, max 8 waiting, one active)
  │    ├─ streamText + Output.object
  │    ├─ schema + language/numeric guards
  │    └─ success → model report
  └─ timeout/error/invalid output → template
```

Timeout is 40 seconds. The route segment allows 45 seconds. The stream always returns a complete
report; a model failure is not a user-visible 429 or empty result.

The queue and rate limiter are in-memory and assume one app process.

## Measured latency

On the local 2 vCPU Docker host, 2026-12-07:

| Path                    | Model       | Prompt tokens | Output tokens |  Total |
| ----------------------- | ----------- | ------------: | ------------: | -----: |
| Docker report route     | `lfm3:1.7b` |           411 |           169 | 20.2 s |
| Structured report route | `lfm3:1.7b` |           450 |           165 | 20.6 s |
| Structured report route | `lfm3:1.7b` |           486 |           169 | 20.9 s |
| Direct structured test  | `lfm3:1.7b` |             — |           289 |  ~27 s |

A 180-token cap truncated the first attempt; the current 320-token cap and 40-second budget keep a
full short report inside the fallback window. The UI shows a loading state for the whole call;
it does not claim token-by-token streaming.

## Telemetry

`ai_events` stores attempt id, kind (`report`), model, source (`llm`/`template`), status
(`ok`/`timeout`/`error`/`rate_limited`/`disabled`), latency, queue wait, and token counts. It does
not store prompts or generated text.

## Health

`/api/health` probes Ollama's `/api/tags` with a one-second timeout and reports one of
`ready`, `model-missing`, `degraded-fallback`, or `not-configured`. The web status stays `ok` and
HTTP 200 when the model is degraded; only a database failure returns 503. Gameplay and the
deterministic report template work in every LLM state.

## Gaps

- Hints and the AI bonus round are not implemented.
- The queue is not multi-process or multi-replica safe.
- The 1.7B model can produce awkward phrasing; the template remains the reliable fallback.
- Demo norms only; the report must not imply clinical validity.
