# AGENTS.md — NeuroSpark IQ

Project-specific instructions for every OpenCode session. The global rules in
`~/.config/opencode/AGENTS.md` still apply; this file adds the rules that keep
NeuroSpark IQ coherent.

## Mission

NeuroSpark IQ is a visual-first, adaptive cognitive assessment web app. It pairs
a deterministic SVG puzzle engine with a small local LLM. It must feel like a
clean psychometric lab crossed with a polished game: bold, tactile, calm, and
never text-heavy.

## Non-negotiables

1. **The deterministic engine grades every scored item.** The LLM never decides
   correctness, writes answer keys, or authors puzzle geometry.
2. **Answer keys stay server-side.** Client DTOs contain scenes, options, and
   interaction metadata only. Never ship `b`, `a`, seeds, solution traces, or
   correct-option indexes before the attempt is complete.
3. **Generators are deterministic and versioned.** No `Math.random`, `Date.now`,
   locale, timezone, or network access in pure puzzle/psychometric code.
4. **Full-scale θ is primary.** Domain scores are experimental indices with
   visible uncertainty; do not present them as five independent IQs.
5. **Norm claims are honest.** v1 ships clearly labeled demo norms. Never claim
   clinical validity, diagnosis, or a representative norm sample.
6. **Gameplay never blocks on the LLM.** AI routes always have a deterministic
   template fallback and a short timeout.
7. **Single SQLite instance.** The in-memory AI queue and SQLite writer assume one
   app process. Do not claim multi-replica safety without redesigning both.
8. **No clinical or high-stakes use.** No medical, educational-placement, hiring,
   or eligibility decisions.

## Commands

```bash
pnpm dev                 # Next.js dev server (Turbopack is the default in Next 16)
pnpm build               # production build
pnpm start               # production server
pnpm typecheck           # tsc --noEmit
pnpm lint                # ESLint directly; `next lint` no longer exists
pnpm lint:fix
pnpm format              # Prettier write
pnpm format:check
pnpm test                # Vitest
pnpm test:coverage
pnpm db:generate         # Drizzle migration from schema
pnpm db:migrate          # apply migrations to the local SQLite file
pnpm db:seed             # deterministic synthetic leaderboard cohort
pnpm e2e                 # Playwright (added in Phase 6)
```

Docker:

```bash
make up                  # full stack, model pull
make up-lite             # app + SQLite only
make health
make docker-test         # build/start/health-check lite
```

Never run `npm` or `yarn`; this is a pnpm-only repository.

## TypeScript

- `strict: true`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `noUnusedLocals`, `noUnusedParameters`, `noImplicitOverride`.
- No `any`, no `@ts-ignore`, no non-null assertions outside tests without a
  written reason. Prefer `unknown` + Zod parsing at boundaries.
- Use discriminated unions and `satisfies` for contracts. Export inferred types
  from Zod schemas; do not duplicate DTO types by hand.
- Keep pure domain modules free of React, DB, `fetch`, and browser globals.
- Validate every API request, env value, DB JSON column, and LLM response with
  Zod. Parse at the boundary; trust typed data inside.
- Use `import type` for type-only imports. Prefer `type` aliases for plain data
  and `interface` only for extension points.

## Architecture boundaries

- `src/lib/puzzles/**` — pure deterministic generators, solvers, scene graph.
- `src/lib/psychometrics/**` — pure IRT, CAT, scoring, norms, validity.
- `src/lib/ai/**` — provider abstraction, prompts, schemas, fallback, queue.
- `src/lib/db/**` — Drizzle schema, client, queries, migrations.
- `src/app/api/**` — HTTP validation, ownership, rate limits, streaming only.
- `src/components/**` — presentation and interaction. No scoring logic.
- Server-only modules must `import 'server-only'`.

Do not import `src/lib/db` or `src/lib/ai` into client components.

## Determinism and puzzle rules

- Use the project seeded RNG. Seed = generator + version + stable parameters.
- A generator returns a typed scene graph, options, answer key, solution trace,
  complexity, and prior IRT parameters.
- Every generator ships an **independent solver** that re-derives the answer.
  Tests must not merely compare the generator to itself.
- Exactly one option may satisfy all rules. Deduplicate options by canonical
  visual hash, not by SVG string.
- Encode differences with shape, count, rotation, position, or pattern. Color
  alone is never sufficient.
- Add a property test for every generator: 10k seeds, one correct option, unique
  options, finite geometry, valid schema, payload < 30 KB, generation < 10 ms.
- Bank items are versioned. Changing a generator's output requires a version
  bump and a migration note; never silently invalidate old attempts.

## Psychometrics

- Read `docs/PSYCHOMETRICS.md` before changing scoring.
- 2PL: `P(θ) = 1 / (1 + exp(-a(θ - b)))`; EAP on a fixed quadrature grid.
- Item selection: Fisher information near θ̂, domain quotas, top-k jitter,
  no repeats. Do not reveal θ or item parameters during the test.
- Always report SE and a 95% CI. Round for display, never for storage.
- Store the norm version, item-parameter version, and engine version with every
  completed attempt.
- Demo norms carry `is_demo = 1` and must be labeled in the UI.
- Validity flags widen confidence; they never silently alter θ.
- Never make a psychometric claim without a test or a citation.

## AI layer

- AI SDK 7: use `streamText` + `Output.object` and `experimental_useObject`.
  `streamObject` no longer exists.
- Ollama options live on the provider: `think: false`, `num_ctx`, `num_thread`,
  `num_predict`, `temperature`, `top_k`, `repeat_penalty`.
- Every AI response uses a strict Zod schema with max lengths and enums.
- LLM output is rendered as text/schema fields, never raw HTML.
- Prompts receive structured app data only. Never include raw nicknames or
  user-authored text that could carry instructions.
- AI bonus rounds: the LLM may select a generator + preset + theme from a closed
  allowlist. The server generates and validates the puzzle.
- AI routes: FIFO queue, single concurrency, timeout, per-IP/profile rate limit,
  and deterministic fallback. A 429 or timeout must still produce a report.

## UI / UX

- Mobile-first. Test at 320px, 360px, 390px, 768px, 1024px, and 1440px.
- Answer tiles: minimum 96×96 mobile, 140×140 desktop. Primary CTAs: 56–72px.
- Use `100dvh`, safe-area insets, and the bottom thumb zone. Zero horizontal
  overflow. Do not disable pinch zoom.
- One primary action per screen. Reduce text; use icons, shapes, and short labels.
- Themes: light, dark, kids; high-contrast and colorblind-pattern modes.
- Respect `prefers-reduced-motion`; keep puzzle timing intact for working memory.
- Every SVG has `<title>`/`<desc>` and answer buttons have semantic labels.
- No flashing above 3 Hz. Sound is synthesized Web Audio, muted by default in
  tests and always toggleable.
- Never reveal the correct answer during a scored test; explanations are
  post-test only.

## Data and security

- SQLite via libSQL, WAL mode, `busy_timeout=5000`, `foreign_keys=ON`.
- Run migrations through Drizzle; never edit applied migration files.
- Answer writes are transactional and idempotent. Replayed submissions return
  the stored result without advancing the attempt.
- Anonymous profile cookie: HMAC-signed, `HttpOnly`, `SameSite=Lax`, `Secure`
  on HTTPS. No accounts, no email, no birthdate.
- Leaderboard is opt-in. Ages 6–12 default to off. Synthetic entries are marked.
- Logs are pino JSON with request IDs; redact cookies/authorization. Never log
  prompts, answer keys, IPs, or raw nicknames.
- Validate origin on mutating routes; rate-limit profile, answer, and AI routes.
- Do not fetch arbitrary URLs from user input. External LLM URLs are
  env-controlled unless `ALLOW_CLIENT_LLM_URL=true` is explicitly set.
- Every data feature needs export/delete coverage.

## Docker and 2 vCPU

- Multi-stage Dockerfile; Next standalone; non-root UID/GID 1001.
- `data-init` chowns `app_data`; `db-migrate` and `web` run as 1001.
- `web` depends on `db-migrate`, not on the model pull. Health reports
  `degraded-fallback` while Ollama loads.
- Ollama is on the internal `backend` network; no host port. Model pull uses an
  outbound-only `egress` network. Strict air-gap uses a pre-baked model image.
- Keep the lite path working: `compose.lite.yaml` + `make up-lite`, no model.
- Do not add a runtime dependency or service without checking its 2 vCPU/RAM
  and image-size cost.

## Testing and definition of done

A change is done only when:

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and
  `pnpm build` pass.
- New logic has tests. New generators have 10k-seed solvability tests.
- UI changes have mobile + desktop Playwright coverage and an axe check with no
  serious/critical issues.
- Docker changes pass `docker compose config -q` and the lite smoke test.
- No client response leaks answer keys or item parameters.
- README/ARCHITECTURE/CHANGELOG are updated when behavior changes.
- If a check cannot run, report the exact blocker and what remains unverified.

## Git and PR workflow

- Branch from `main`: `feat/…`, `fix/…`, `docs/…`, `ci/…`, `test/…`, `chore/…`.
- Conventional Commits only. Squash merge. Delete the branch after merge.
- `main` is the development trunk. Do not add a permanent `dev` branch.
- `production` is the release branch and accepts only PRs from `main` or `hotfix/*`, titled
  `release: …` or `hotfix: …`. Promote `main` to `production` only after it is green.
- Create version tags only on `production`; the release and container workflows verify that the tag
  is on that branch.
- Hotfix from `production`, merge to `production`, then backport to `main`.
- Keep PRs scoped to one slice. A PR over ~400 changed lines needs a reason.
- PR body: summary, screenshots (mobile + desktop), tests run, Docker impact,
  accessibility impact, psychometric impact, breaking changes.
- Never commit `.env`, database files, model weights, backups, tokens, or
  personal data. Never force-push.
- Do not push to the public remote until the user has confirmed the exact
  command. Public history is effectively permanent.

## Dependencies and licenses

- Prefer the standard library and existing dependencies. Add a dependency only
  with a stated reason, size/license check, and 2 vCPU impact.
- The app is MIT. The default model (`lfm3:1.7b`) is **LFM Open License v1.0**,
  not MIT. Keep model licenses in `THIRD_PARTY_NOTICES.md` and
  `docs/licenses/`.
- Bundled fonts must be OFL/Apache-compatible and attributed.
- Never use trademarks such as “Raven’s” or “WAIS/WISC” to imply affiliation.
  Use them only in methodology/disclaimer text with accurate framing.

## Forbidden

- `dangerouslySetInnerHTML` for puzzle or LLM content.
- Client-side grading or answer-key hydration.
- LLM-generated answer keys, geometry, or scores.
- Unseeded randomness in generators or scoring.
- Clinical/diagnostic language, “guaranteed IQ,” or fake norm claims.
- Fake badges, fabricated benchmarks, or invented test results.
- Editing `~/.config/opencode/opencode.jsonc` or its `AGENTS.md`.
- Committing secrets or pushing a public repo without final confirmation.

## When blocked

Stop and ask. A good question changes what we build: norming claims, privacy
defaults, model licensing, or a public push. Do not guess on irreversible or
externally visible actions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
