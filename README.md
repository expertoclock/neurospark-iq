# NeuroSpark IQ

[![CI](https://github.com/expertoclock/neurospark-iq/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/ci.yml)
[![Docker CI](https://github.com/expertoclock/neurospark-iq/actions/workflows/docker-ci.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/docker-ci.yml)
[![CodeQL](https://github.com/expertoclock/neurospark-iq/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/codeql.yml)
[![Lighthouse](https://github.com/expertoclock/neurospark-iq/actions/workflows/lighthouse.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/lighthouse.yml)
[![Release](https://img.shields.io/github/v/release/expertoclock/neurospark-iq?display_name=tag&sort=semver)](https://github.com/expertoclock/neurospark-iq/releases)
[![GHCR](https://img.shields.io/badge/GHCR-ghcr.io%2Fexpertoclock%2Fneurospark--iq-2496ed?logo=github)](https://github.com/expertoclock/neurospark-iq/pkgs/container/neurospark-iq)

![License](https://img.shields.io/badge/license-MIT-6c5ce7)
![Next.js](https://img.shields.io/badge/Next.js-16.5-000000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed)

**Visual adaptive cognitive assessment with a deterministic puzzle engine and a local LLM.**

NeuroSpark IQ is a mobile-first web app that measures five visual cognitive domains with
procedurally generated SVG puzzles, adapts item difficulty with IRT 2PL, and uses a bundled
small language model for optional coaching. Every scored answer is graded by deterministic
code, never by the model.

> **Status:** Phase 6 AI coach. The five visual domains, IRT scoring, assessment API, playable flow,
> demo leaderboard, attempt ledger, and optional local coach report are implemented with 178
> unit/integration tests and 10 Playwright checks; hints, the AI bonus round, and deeper trajectory
> analytics remain.

---

## Why this exists

Most online IQ tests are either text-heavy quizzes or opaque score generators. NeuroSpark IQ is
an attempt to make a serious psychometric-style assessment feel like a clean, tactile game:
huge visual puzzles, honest confidence intervals, and no clinical theater.

## See it

<p align="center">
  <img src="docs/screenshots/landing-1440.png" alt="NeuroSpark IQ landing page with a visual matrix motif" width="760" />
</p>

<p align="center">
  <img src="docs/screenshots/play-390.png" alt="A generated Gf matrix puzzle on a phone" width="290" />
  <img src="docs/screenshots/result-390.png" alt="A result screen with an IQ estimate, 95% interval, and coach note" width="290" />
</p>

<p align="center">
  <img src="docs/screenshots/leaderboard-1440.png" alt="The demo-cohort leaderboard with synthetic entries marked" width="760" />
</p>

Screenshots are from the Docker build. The result is a **demo-norm estimate**, not a clinical
score; the leaderboard is a synthetic demo cohort.

## Experience roadmap

- **Five visual domains:** fluid reasoning, visual-spatial processing, pattern/sequence logic,
  working memory, and processing speed.
- **Three adaptive modes:** Quick Spark (12 items), Standard (25), Deep Cognitive Pro (40).
- **IRT 2PL scoring:** ability estimate, standard error, 95% confidence interval, demo-normed
  estimate, percentile, tier, and experimental domain indices.
- **Deterministic SVG engine:** every scored puzzle is generated and solved by verifiable code.
- **Playable client:** avatar/age onboarding, mode and calm-mode selection, five puzzle
  interactions, server-authoritative timing, and a result screen with interval, tier, domain
  snapshot, validity note, and data download/delete.
- **Demo leaderboard:** opt-in best-score rankings with mode, age, and per-domain boards; synthetic
  entries are visibly marked.
- **Attempt history:** a stored ledger of completed, in-progress, and abandoned runs with
  estimates, intervals, validity, and resume/result links.
- **Local AI coach:** `lfm3:1.7b` via Ollama writes a short structured note from the stored scores.
  It is opt-in, non-clinical, guarded against unsafe phrasing, and always falls back to a
  deterministic template. Hints and the bonus round are still planned.
- **Visual-first UI:** giant answer tiles, keyboard shortcuts, calm mode, colorblind-safe shape and
  pattern differences, kids theme, system dark theme, and an installable PWA (next).
- **Deeper analytics:** IQ distribution curve and five-domain percentile radar; gauge, adaptive
  trajectory, and speed/accuracy curves remain planned.

## Quick start (development)

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The seed creates a clearly marked synthetic
leaderboard cohort so the ranking UI has data before real attempts exist.

The playable flow is:

1. `/onboarding` — pick an avatar and age group, then a mode and calm-mode preference.
2. `/play/[id]` — the server loads the owned attempt; the client runs the puzzle interaction.
3. `/results/[id]` — the server loads the stored score; the client renders the result ledger and
   offers an optional coach note.
4. `/leaderboard` — demo-cohort rankings with mode, age, and per-domain filters.
5. `/history` — the signed profile's attempt ledger with resume/result links.

`pnpm db:migrate` applies the attempt-snapshot migrations. `pnpm db:seed` creates the marked
synthetic leaderboard cohort. The API contract is documented in [`docs/API.md`](docs/API.md); UI
behavior and known gaps are in [`docs/UI.md`](docs/UI.md); the model, prompt, queue, fallback, and
measured latency are in [`docs/LLM.md`](docs/LLM.md).

### Quality gates

```bash
pnpm test        # Vitest unit and integration tests
pnpm e2e         # Playwright smoke + axe at 390 and 1440 px
pnpm check       # typecheck, lint, format, tests, production build
```

The first local E2E run needs `pnpm e2e:install` (or `pnpm exec playwright install chromium`).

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
[`docs/GITHUB_BADGES_PLAYBOOK.md`](docs/GITHUB_BADGES_PLAYBOOK.md). The launch pack, demo script,
and honest community drafts are in [`docs/LAUNCH.md`](docs/LAUNCH.md); the pinned Discussion
welcome post is in [`docs/DISCUSSIONS.md`](docs/DISCUSSIONS.md); the branch and release model is in
[`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md).

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Security reports go through GitHub’s private
vulnerability reporting; see [`SECURITY.md`](SECURITY.md).

## License

MIT for the application code. The default model, `lfm3:1.7b`, is licensed separately under the
**LFM Open License v1.0**; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
