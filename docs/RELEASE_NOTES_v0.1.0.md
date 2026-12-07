# v0.1.0 — Visual assessment and local coach

First public milestone: a playable, self-hostable, deterministic cognitive assessment with an
optional local coach.

## Highlights

- Deterministic SVG puzzle engine across five domains: Gf matrices, Gv rotation/mirror/cube nets,
  Gq sequences, Gwm span/N-back, and Gs speed matching.
- IRT 2PL scoring with EAP, SE, 95% intervals, demo norms, validity widening, and experimental
  domain indices.
- Anonymous profile cookie, server-authoritative timing, idempotent grading, export, and delete.
- Mobile-first play and result screens with keyboard shortcuts, calm mode, kids and OS-dark
  palettes, and explicit demo-norm labeling.
- Demo leaderboard with synthetic rows marked, opt-in best-score sync, and attempt history.
- Optional `lfm3:1.7b` coach note with strict structured output, numeric and language guards, a
  single-concurrency queue, and a deterministic template fallback.
- Docker full stack with Ollama, lite stack without a model, migrations, demo seed, SQLite backup,
  and CPU model benchmark.

## Verification

- 175 tests across 30 files.
- `pnpm check`: typecheck, ESLint, Prettier, Vitest, production build.
- CI, Docker CI, CodeQL, Lighthouse, and Trivy green on the merge commit.
- Live Docker report with `lfm3:1.7b`: 20.2 s, 411 prompt tokens, 169 output tokens.
- Screenshots captured from the Docker build at mobile and desktop widths.

## Container image

`v0.1.0` is published for `linux/amd64` and `linux/arm64`:

```bash
docker pull ghcr.io/expertoclock/neurospark-iq:0.1.0
```

The package is public. For a complete stack, use `make up-lite` or `make up` instead of running
the standalone image by itself.

## Honest limits

- Norms are **demo norms**, not a representative sample.
- Not a clinical assessment, diagnosis, or eligibility tool.
- Domain indices are experimental; full-scale θ is primary.
- The local model is an explanation layer only; it never grades or writes answer keys.
- The queue and rate limiter assume one app process.

## Run it

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Or:

```bash
make up-lite   # app + SQLite, template reports
make up        # app + SQLite + Ollama + model
```

See [`README.md`](../README.md), [`docs/DOCKER.md`](DOCKER.md), and
[`docs/LLM.md`](LLM.md).

## Known gaps

- No Playwright/axe suite yet.
- AI hints and the optional bonus round are not implemented.
- Deeper analytics (bell curve, radar, adaptive trajectory) are not implemented.
- No PWA install flow or synthesized audio yet.
