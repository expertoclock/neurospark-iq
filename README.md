# NeuroSpark IQ

[![CI](https://github.com/expertoclock/neurospark-iq/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/ci.yml)
[![Docker CI](https://github.com/expertoclock/neurospark-iq/actions/workflows/docker-ci.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/docker-ci.yml)
[![CodeQL](https://github.com/expertoclock/neurospark-iq/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/codeql.yml)
[![Lighthouse](https://github.com/expertoclock/neurospark-iq/actions/workflows/lighthouse.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/lighthouse.yml)

![License](https://img.shields.io/badge/license-MIT-6c5ce7)
![Next.js](https://img.shields.io/badge/Next.js-16.5-000000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed)

**Visual adaptive cognitive assessment with a deterministic puzzle engine and a local LLM.**

NeuroSpark IQ is a mobile-first web app that measures five visual cognitive domains with
procedurally generated SVG puzzles, adapts item difficulty with IRT 2PL, and uses a bundled
small language model for optional coaching. Every scored answer is graded by deterministic
code, never by the model.

> **Status:** Phase 3 assessment API. All five visual domains, the IRT 2PL scoring engine, and the
> server-authoritative assessment loop are implemented with 132 tests; the playable UI, reports,
> leaderboard, and local AI coach remain. The current app is a visual scaffold with a working
> SQLite schema, demo leaderboard seed, full/lite Docker stacks, and a verified end-to-end
> assessment API, not yet a playable assessment.

---

## Why this exists

Most online IQ tests are either text-heavy quizzes or opaque score generators. NeuroSpark IQ is
an attempt to make a serious psychometric-style assessment feel like a clean, tactile game:
huge visual puzzles, honest confidence intervals, and no clinical theater.

## Planned experience

- **Five visual domains:** fluid reasoning, visual-spatial processing, pattern/sequence logic,
  working memory, and processing speed.
- **Three adaptive modes:** Quick Spark (12 items), Standard (25), Deep Cognitive Pro (40).
- **IRT 2PL scoring:** ability estimate, standard error, 95% confidence interval, age-normed
  estimate, percentile, tier, and archetype.
- **Deterministic SVG engine:** every scored puzzle is generated and solved by verifiable code.
- **Local AI coach:** `lfm3:1.7b` via Ollama for age-adapted reports, hints, and an optional
  bonus round — with a deterministic template fallback that always works.
- **Visual-first UI:** giant answer tiles, keyboard shortcuts, calm mode, sound, colorblind-safe
  patterns, kids theme, and an installable PWA.
- **Honest analytics:** gauge, bell curve, domain radar, adaptive trajectory, speed/accuracy
  profile, history, and a leaderboard with clearly marked demo data.

## Quick start (development)

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The seed creates a clearly marked synthetic
leaderboard cohort so the ranking UI has data before real attempts exist.

### Docker

```bash
make up          # app + SQLite + Ollama + model pull
make health
make logs
make down        # preserves SQLite and model volumes
```

`make up` creates `.env` with a generated `APP_SECRET` if it is missing. The first run pulls the
Ollama image and the ~1.1 GB `lfm3:1.7b` model; the web app is available while the model loads.

For CI or a low-RAM demo host:

```bash
make up-lite     # app + SQLite only, no model
make docker-test # build, start, and health-check the lite stack
```

See [`docs/DOCKER.md`](docs/DOCKER.md) for the topology, permission chain, model pull, GPU
override, and troubleshooting, and [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) for the measured
CPU model latency.

### Assessment API

The anonymous profile, adaptive attempt, answer, completion, export, and delete routes are
documented in [`docs/API.md`](docs/API.md). The API is server-authoritative: it owns item
selection, timing, grading, score persistence, and the answer keys. A client only receives the
current scene and interaction metadata.

## Stack

| Layer      | Choice                                                     |
| ---------- | ---------------------------------------------------------- |
| Framework  | Next.js 16.5 (App Router, Turbopack, standalone)           |
| UI         | React 19.3, Tailwind CSS 4.3, shadcn/Radix, Lucide, Motion |
| Language   | TypeScript 5.9, strict mode                                |
| State      | Zustand (settings), server-authoritative attempts          |
| Validation | Zod 4                                                      |
| Database   | Drizzle ORM + libSQL/SQLite (WAL)                          |
| AI         | Vercel AI SDK 7 + `ai-sdk-ollama` + Ollama                 |
| Tests      | Vitest 5, Playwright, axe                                  |
| Runtime    | Node 22 Alpine, non-root, 2 vCPU/4 GB target               |

## Scientific posture

NeuroSpark IQ is **not** a clinical assessment and is not affiliated with Pearson, WAIS, WISC,
or Raven’s Progressive Matrices. Version 1 uses **demo norms** that are clearly labeled in the
UI. Scores are estimates with confidence intervals, not diagnoses. Do not use them for medical,
educational-placement, hiring, or eligibility decisions.

The psychometric design is documented in [`docs/PSYCHOMETRICS.md`](docs/PSYCHOMETRICS.md): the
2PL model, fixed-grid EAP, adaptive selection, demo norms, and validity screening. The
deterministic engine contract is documented in [`docs/PUZZLE_ENGINE.md`](docs/PUZZLE_ENGINE.md).

## Repository guardrails

Every session and contribution follows [`AGENTS.md`](AGENTS.md): deterministic grading, no
client-side answer keys, mobile-first accessibility, honest norms, and a 2 vCPU Docker budget.
The repository automation and honest badge strategy are documented in
[`docs/GITHUB_BADGES_PLAYBOOK.md`](docs/GITHUB_BADGES_PLAYBOOK.md).

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Security reports go through GitHub’s private
vulnerability reporting; see [`SECURITY.md`](SECURITY.md).

## License

MIT for the application code. The default model, `lfm3:1.7b`, is licensed separately under the
**LFM Open License v1.0**; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
