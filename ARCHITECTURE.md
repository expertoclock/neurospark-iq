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

## Planned data flow

1. Browser creates an anonymous profile (HMAC cookie) and starts an attempt.
2. Server selects an item from the bank, stores the answer key, and sends only the scene,
   options, interaction type, and timing metadata.
3. Browser submits a response; server grades it in a transaction, updates EAP θ/SE, and selects
   the next item using Fisher information plus domain quotas.
4. On completion, the server computes the final θ, age-normed estimate, CI, percentiles, tier,
   archetype, and validity, then persists the result.
5. Results render from stored data. The AI report/hint routes stream structured JSON, with a
   deterministic template fallback.

## Non-goals for v1

- Multi-replica deployment or horizontal scaling.
- Postgres parity (the SQLite schema is dialect-specific).
- Clinical validity or representative norms.
- Offline gameplay or a service worker.
- LLM-authored puzzle geometry or answer keys.

## Related documents

- [`AGENTS.md`](AGENTS.md) — engineering guardrails.
- [`README.md`](README.md) — product overview and quick start.
- `docs/PSYCHOMETRICS.md`, `docs/PUZZLE_ENGINE.md`, `docs/DOCKER.md`, `docs/LLM.md` — added as
  their phases land.
