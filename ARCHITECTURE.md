# Architecture

NeuroSpark IQ is a single Next.js 16 application, a SQLite database, and an optional Ollama
sidecar. There are no required external services. The deterministic assessment engine owns
scoring; the LLM is an optional explanation layer.

## System shape

```text
Browser / PWA
    │  scene + options only
    ▼
Next.js 16 standalone
    ├── App Router UI
    ├── Route handlers: Zod, ownership, rate limits, AI queue
    ├── Pure domain engine: IRT + deterministic SVG puzzles
    ├── Drizzle ORM ──► SQLite WAL (app_data)
    └── AI SDK 7 ──► Ollama (internal network)
```

## Layers

| Layer  | Location                                   | Responsibility                                 |
| ------ | ------------------------------------------ | ---------------------------------------------- |
| UI     | `src/app`, `src/components`                | Render, input, motion, settings                |
| HTTP   | `src/app/api`                              | Validation, ownership, streaming, limits       |
| Domain | `src/lib/psychometrics`, `src/lib/puzzles` | Scoring and puzzle generation                  |
| Data   | `src/lib/db`                               | Schema, queries, migrations, transactions      |
| AI     | `src/lib/ai`                               | Provider abstraction, prompts, fallback, queue |
| Ops    | `Dockerfile`, `compose*.yaml`, `Makefile`  | Runtime, health, persistence                   |

## Invariants

1. The deterministic engine grades every scored item.
2. The client never receives answer keys or item parameters during an attempt.
3. Generators are seeded, versioned, and independently solvable.
4. Full-scale θ is primary; domain indices are experimental.
5. Demo norms are labeled; no clinical claims.
6. LLM failure never blocks gameplay or results.
7. SQLite and the in-memory AI queue assume one app process.

## Runtime

The default runtime is `docker compose -f compose.yaml up -d`: a non-root Next.js standalone
container, a SQLite volume, a one-shot migrator/seed job, and an Ollama sidecar on an internal
backend network. The web app does not wait for the model pull. The lite path
(`compose.lite.yaml`) runs app + SQLite only. Full details are in
[`docs/DOCKER.md`](docs/DOCKER.md).

## Data model (v1)

| Table                 | Purpose                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `profiles`            | Anonymous player identity, avatar, age bracket, leaderboard opt-in                                                 |
| `attempts`            | Mode, status, timing, final θ/SE/IQ/CI, tier, archetype, validity, norm version                                    |
| `attempt_items`       | Served item snapshot, generated params, solver analysis, server-only answer key, response, latency, θ before/after |
| `leaderboard_entries` | Overall and per-domain rankings; synthetic rows are marked                                                         |
| `norm_sets`           | Versioned demo/collected norm parameters by domain and age bracket                                                 |
| `ai_events`           | LLM/report latency and status without prompts or PII                                                               |
| `app_meta`            | Health probe, demo seed version, and engine metadata                                                               |

IDs are UUID text, timestamps are epoch milliseconds, and JSON columns are validated with Zod at
the boundary. SQLite runs in WAL mode with `busy_timeout=5000` and `foreign_keys=ON`. The demo
seed creates 600 synthetic samples across 4 age brackets and 3 modes, plus 5 domain rows each
(3,600 leaderboard rows total).

## Assessment flow (v1)

1. Browser creates an anonymous profile (HMAC cookie) and starts an attempt.
2. Server selects an item from the bank, stores the generated params, answer key, analysis, and
   timing, and sends only the scene, options, interaction type, and timing metadata.
3. Browser submits a response; server validates it, grades it with the independent solver in a
   transaction, updates EAP θ/SE, and selects the next item using Fisher information plus domain
   quotas. Duplicate submissions return the stored state without advancing.
4. On completion, the server computes the final θ, demo-normed estimate, CI, percentile, tier,
   domain indices, and validity, then persists the versioned result. Opt-in profiles also update
   their best overall/domain leaderboard rows.
5. Results render from stored data. The optional coach report calls the local Ollama model through
   a single-concurrency queue, validates strict structured output, and falls back to a deterministic
   template on every failure path.

## Client routes

- `/` renders the static landing page.
- `/onboarding` creates or reuses the anonymous profile and starts an attempt.
- `/play/[id]` server-loads the owned attempt for first paint, then runs the interaction client.
- `/results/[id]` server-loads the stored result and renders the score ledger.
- `/leaderboard` server-renders the public demo rankings and filters.
- `/history` server-loads the signed profile's attempt ledger.

Mutations still go through the API. The server pages read the signed cookie and the same owned
attempt directly, avoiding a client loading round-trip.

## Non-goals for v1

- Multi-replica deployment or horizontal scaling.
- Postgres parity (the SQLite schema is dialect-specific).
- Clinical validity or representative norms.
- Offline gameplay or a service worker.
- LLM-authored puzzle geometry or answer keys.

## Related documents

- [`AGENTS.md`](AGENTS.md) — engineering guardrails.
- [`README.md`](README.md) — product overview and quick start.
- [`docs/PUZZLE_ENGINE.md`](docs/PUZZLE_ENGINE.md) — deterministic scene graph, contracts,
  validation, and bank.
- [`docs/PSYCHOMETRICS.md`](docs/PSYCHOMETRICS.md) — 2PL model, EAP, CAT, demo norms, validity.
- [`docs/API.md`](docs/API.md) — profile cookie, attempt lifecycle, timing, idempotency, errors.
- [`docs/UI.md`](docs/UI.md) — play/result routes, interactions, visual system, known gaps.
- [`docs/LLM.md`](docs/LLM.md) — coach report, prompt data, guardrails, queue, fallback, latency.
