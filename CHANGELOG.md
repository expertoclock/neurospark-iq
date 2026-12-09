# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Phase 1 foundation: Next.js 16.5, React 19.3, Tailwind CSS 4.3, strict TypeScript 5.9.
- ESLint, Prettier, Commitlint, Husky, lint-staged, and Vitest.
- `AGENTS.md` project guardrails and the first visual landing shell.
- Basic `/api/health` web check.
- MIT license, contribution guide, security policy, code of conduct, and architecture notes.
- Drizzle/libSQL data layer with profiles, attempts, item snapshots, leaderboard entries, norms,
  AI events, app metadata, WAL initialization, migrations, and a deterministic demo seed.
- Database health check wired into `/api/health`.
- Multi-stage Docker runtime with standalone Next.js, non-root web/migrator users, and a
  data-volume permission bootstrap.
- Compose app/LLM modules, lite mode, dev source mounts, GPU override, Ollama model bootstrap,
  health checks, resource limits, and the Makefile workflow.
- SQLite snapshot backups and a CPU LLM benchmark command, with measured `lfm3:1.7b` latency.
- GitHub Actions for quality, Docker CI, multi-arch GHCR publishing, CodeQL, Lighthouse, release,
  and PR labeling; Dependabot, issue forms, PR template, CODEOWNERS, social preview, and the
  badges playbook.
- Deterministic puzzle core: seeded RNG, strict typed scene graph, semantic fill/pattern tokens,
  canonical visual fingerprints, client/server contracts, independent-solver validation, bank
  metadata, and 42 core tests.
- Gf progressive matrix generator with five attributes, row/column sequence rules, six-option
  near-miss distractors, an independent rule solver, server-only analysis, a 240-item bank, and a
  10,000-seed solvability suite.
- Gv spatial generators: chiral polygon rotation/mirror/silhouette items, five distractors,
  independent geometric congruence solver, 20,000-seed suite, and a 240-item bank.
- Gv folded-cube-net generator: tree-net folding, oriented face glyphs, isometric cube options,
  independent re-fold solver, 10,000-seed suite, and a 120-item bank.
- Gq sequence generator: visual rhythm cycles and base-10 number patterns, four-option
  near-miss distractors, independent next-term solver, 10,000-seed suite, and a 240-item bank.
- Gwm working-memory generators: Corsi span and visual N-back with server-graded recall/responses,
  20,000-seed suite, and a 240-item bank.
- PR labeler switched to `pull_request` with a same-repo guard after GitHub began blocking
  `pull_request_target` by default on public repositories.
- Gs processing-speed generator: timed exact-glyph matching, six perceptually similar options,
  independent target solver, 10,000-seed suite, and a 240-item bank.
- IRT 2PL psychometric engine: fixed-grid EAP, posterior SE and 95% intervals,
  Fisher-information CAT with exact mode quotas and seeded top-five jitter, demo norms,
  validity-aware CI widening, versioned scoring, and 26 engine tests.
- Anonymous assessment API: HMAC profile cookie, origin checks, in-memory rate limits, adaptive
  attempt serving, server-authoritative timing, transactional idempotent grading, completion
  scoring, profile export/delete, and 31 API tests.
- Pino JSON request logging with request ids and cookie/authorization redaction.
- Attempt snapshots now persist generated spec params, solver analysis, and expected seconds so
  grading never depends on regenerating a puzzle.
- Playable visual client: avatar/age onboarding, mode and calm-mode selection, scene renderer,
  choice/speed/span/N-back interactions, server-loaded play and result pages, result ledger,
  OS-dark and kids palettes, and profile download/delete actions.
- Client copy/format tests for percentile labels, durations, instruction coverage, validity copy,
  and product metadata.
- Demo leaderboard and attempt history: public mode/age/domain rankings, opt-in best-score sync,
  preference switching with backfill/removal, and a server-rendered attempt ledger.
- 13 leaderboard/history service and route tests; client timestamp/age-label coverage.
- Optional AI coach note on completed results: strict structured report schema, AI SDK 7
  `streamText`/`Output.object` with `ai-sdk-ollama`, deterministic template fallback, FIFO
  single-concurrency queue with a 40-second budget, profile rate limit, language and numeric
  guards, `ai_events` telemetry, and a `useObject` result card.
- 26 AI contract, queue, health, numeric-guard, report-service, and report-route tests; live
  `lfm3:1.7b` verification at ~18–21 seconds.
- Launch pack with real Docker screenshots at mobile and desktop widths, a 60-second demo script,
  honest Show HN/Reddit/X drafts, a Discussions welcome post, a sponsor shortlist, and scoped
  good-first-issue definitions.
- Generator property tests now assert correctness only; wall-clock budgets moved to
  `pnpm bench:puzzles` so coverage runs cannot fail on a slow CI runner.
- `v0.1.0` container image published to public GHCR for `linux/amd64` and `linux/arm64`, with a
  README badge and pull instructions.
- Playwright smoke coverage for landing, onboarding, one answered item, leaderboard, a completed
  result, and the keyboard help dialog at 390 and 1440 px, plus axe checks that fail on
  serious/critical findings.
- Real accessibility fixes found by axe: violet text contrast, onboarding progress semantics, and
  avatar accessible-name mismatches.
- Keyboard shortcuts help sheet with a focus trap, `?` trigger, Escape close, and focus return.
- Dedicated `E2E` CI job with Playwright Chromium, traces, screenshots, and failure artifacts.
- Result analytics: illustrative IQ distribution curve with the 95% interval band and a
  five-domain percentile radar; 3 chart-geometry tests.
- Two-branch release model: protected `production` branch, `main` -> `production` promotion PRs,
  `hotfix/*` support, a `Production source` policy check, and tag verification in the release and
  container workflows.

### Planned

- AI hints and the optional AI bonus round.
- Deeper result analytics.
- PWA install flow and synthesized audio.
