# Contributing to NeuroSpark IQ

Thanks for helping build a more honest, more visual cognitive assessment.

## Before you start

- Read [`AGENTS.md`](AGENTS.md). It contains the non-negotiables.
- For psychometric changes, read `docs/PSYCHOMETRICS.md` once it lands.
- For puzzle changes, read `docs/PUZZLE_ENGINE.md` once it lands.
- Open an issue before a large refactor or a new runtime dependency.

## Setup

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Requirements: Node 22+, pnpm 12.24+ (the repo pins both), Docker only when working on the
runtime stack. The seed is synthetic and clearly marked; it never creates real profiles.

## Branches and commits

- Branch from `main`: `feat/…`, `fix/…`, `docs/…`, `ci/…`, `test/…`, `chore/…`.
- Conventional Commits only. Examples:
  - `feat: add matrix generator solver`
  - `fix: prevent duplicate answer advancement`
  - `docs: clarify demo norm limitations`
- Keep PRs scoped. A PR over ~400 changed lines needs a stated reason.
- Squash merge; delete the branch.
- Production promotion and hotfix rules are in [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md).

## Required checks

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

UI changes also need mobile and desktop Playwright coverage once E2E exists. Docker changes need
`docker compose config -q` and the lite smoke test (`make docker-test`). See
[`docs/DOCKER.md`](docs/DOCKER.md).

## Pull request checklist

- [ ] The change is scoped and linked to an issue.
- [ ] Deterministic grading is preserved; no answer keys reach the client.
- [ ] New puzzle logic has an independent solver and 10k-seed property tests.
- [ ] New scoring logic has unit tests and states its assumptions.
- [ ] Mobile (320px+) and desktop layouts were checked; no horizontal overflow.
- [ ] Keyboard, focus, reduced-motion, and colorblind behavior were considered.
- [ ] Screenshots are attached for UI changes.
- [ ] Docker/2 vCPU impact is stated.
- [ ] No secrets, `.env` files, DB files, model weights, or personal data are committed.
- [ ] Docs and CHANGELOG are updated when behavior changes.

## Code rules

- Strict TypeScript; no `any`, `@ts-ignore`, or unexplained non-null assertions.
- Validate at boundaries with Zod.
- Keep `src/lib/puzzles` and `src/lib/psychometrics` pure: no React, DB, network, or browser
  globals.
- Use seeded randomness in generators. Never use `Math.random` or `Date.now` there.
- Never let the LLM grade, generate answer keys, or generate raw geometry.
- Use semantic scene tokens, not hard-coded colors, so themes and colorblind patterns work.
- Respect `prefers-reduced-motion`; never remove working-memory timing that is part of the task.

## Reporting bugs

Use the issue templates. Include the browser/device, test mode, steps to reproduce, expected vs
actual behavior, and a screenshot if it is visual. Do **not** include personal data, cookies, or
database files.

## Security

Do not open a public issue for a vulnerability. Follow [`SECURITY.md`](SECURITY.md).

## Code of Conduct

Participation means agreeing to [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
