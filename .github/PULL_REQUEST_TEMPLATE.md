## Summary

<!-- What changed, and why? Link the issue or phase. -->

## Branch target

- [ ] Feature/fix/docs PR targets `main`.
- [ ] Production promotion targets `production` from `main` or `hotfix/*`, titled `release: …` or
      `hotfix: …`.

## Type

- [ ] Feature
- [ ] Fix
- [ ] Refactor
- [ ] Documentation
- [ ] CI / tooling
- [ ] Tests

## Verification

- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm format:check`
- [ ] `pnpm test`
- [ ] `pnpm build`
- [ ] Docker: `docker compose config -q` and/or `make docker-test`
- [ ] E2E / axe (if UI)

## Screenshots

<!-- Mobile and desktop screenshots for UI changes. -->

| Mobile | Desktop |
| ------ | ------- |
|        |         |

## Accessibility

- [ ] Keyboard path works.
- [ ] Focus is visible and managed after state changes.
- [ ] Contrast and target sizes hold in light/dark/kids/high-contrast modes.
- [ ] Color is not the only cue.
- [ ] `prefers-reduced-motion` is respected.
- [ ] Axe has no serious/critical findings (when E2E exists).

## Psychometrics and puzzles

- [ ] The deterministic engine still grades every scored item.
- [ ] No answer key, seed, or item parameters reach the client during an attempt.
- [ ] New generators have an independent solver and 10k-seed property coverage.
- [ ] Norm/score claims are honest and label demo data.
- [ ] LLM output is schema-validated and never grades.

## Docker and data

- [ ] No `.env`, database, backup, model weight, or secret committed.
- [ ] SQLite permissions and WAL still work for UID/GID 1001.
- [ ] Resource limits and 2 vCPU behavior were considered.
- [ ] Migrations are generated, committed, and forward-only.

## Breaking changes

<!-- Describe schema, API, cookie, or runtime changes. Write "None" if none. -->

## Checklist

- [ ] Scoped to one vertical slice.
- [ ] Docs and CHANGELOG updated when behavior changes.
- [ ] No fake benchmarks, badges, or norm claims.
