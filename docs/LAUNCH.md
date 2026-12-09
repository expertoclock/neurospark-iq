# Launch pack

This is the honest launch kit for NeuroSpark IQ. It exists to earn attention for the project, not
to manufacture badges, stars, or engagement. The goal is useful feedback and the first real users.

## One-line pitch

A visual, adaptive cognitive assessment with deterministic puzzle grading, honest confidence
intervals, and an optional local coach.

## What is real

- Five deterministic SVG puzzle families, generated from a seeded engine.
- Independent solvers grade every scored item server-side.
- IRT 2PL scoring with EAP, SE, 95% intervals, demo norms, and validity flags.
- Anonymous profile cookie, no accounts, export and delete.
- Optional `lfm3:1.7b` coach note with a deterministic template fallback.
- SQLite, Docker full/lite stacks, 178 tests, and 10 Playwright checks.

## What is demo-only

- Norms are synthetic demo norms, clearly labeled. They are not representative or clinical.
- The leaderboard is a seeded synthetic cohort; real entries are opt-in and marked.
- Domain indices are experimental and should not be read as five independent IQs.
- The coach note is a reflection on stored scores, not a diagnosis or a second opinion.

Never describe the result as clinical, diagnostic, guaranteed, or representative. If a community
asks "is this a real IQ test?", the answer is: it is a demo-normed estimate with uncertainty, not
a clinical assessment.

## Assets

- `docs/screenshots/landing-1440.png` — landing hero, desktop
- `docs/screenshots/landing-390.png` — landing hero, mobile
- `docs/screenshots/onboarding-390.png` — avatar and age step
- `docs/screenshots/play-390.png` — Gf matrix item, mobile
- `docs/screenshots/play-1440.png` — Gf matrix item, desktop
- `docs/screenshots/result-390.png` — result and coach card, mobile
- `docs/screenshots/result-1440.png` — result and domain snapshot, desktop
- `docs/screenshots/leaderboard-1440.png` — demo-cohort leaderboard
- `docs/screenshots/leaderboard-390.png` — leaderboard, mobile
- `docs/screenshots/history-1440.png` — attempt history
- `docs/screenshots/history-390.png` — attempt history, mobile

The screenshots are from the real Docker build. The result shown is a demo-norm estimate, not a
clinical score.

## 60-second demo script

1. Open the landing page; pause on the visual matrix.
2. Start onboarding; pick an avatar and age group.
3. Open a Gf matrix item; say the rule out loud.
4. Finish a Quick Spark run.
5. Show the estimate, 95% interval, validity note, and experimental domain bars.
6. Click **Get coach note**; show the Local AI or Offline summary label.
7. Open the demo leaderboard and the attempt history.

Suggested caption:

> A visual cognitive assessment where the deterministic engine grades every item and the local
> model only writes the reflection. Demo norms, honest intervals, no clinical claims.

## Before launch

- [ ] Deploy a public demo (see below).
- [x] `v0.1.0` was released before the production branch existed; all future tags must be cut
      from `production`.
- [ ] Promote `main` to `production` and tag the release from `production`; tags from `main`
      fail the release and container checks.
- [ ] Confirm the demo is reachable at 320, 390, 768, 1024, and 1440 px.
- [ ] Verify profile export and delete on the public demo.
- [ ] Confirm `LLM_ENABLED=false` works on the demo, or the full stack is healthy.
- [ ] Check the social preview, topics, description, and pinned discussion.
- [ ] Ensure no `.env`, SQLite files, model weights, backups, or secrets are tracked.
- [ ] Pin the welcome discussion and add the launch links.
- [ ] Prepare answers for the three questions below.

### Hosted demo: lite path

For a public demo without a model:

```bash
make up-lite
```

Set `APP_URL` to the public origin and a strong `APP_SECRET` in `.env`. Keep port 3000 behind a
TLS reverse proxy. Do not expose SQLite, Ollama, or the Docker socket. The AI card will show the
template fallback.

### Hosted demo: full path

Use a 2 vCPU / 4 GB VM with `make up`. Keep Ollama on the internal backend network; do not publish
port 11434. The first report can take ~20 s on the local CPU model. The web app starts before the
model finishes pulling, so early visitors get the template.

### Questions to expect

**"Is this a real IQ test?"**
No. It is a demo-normed visual cognitive assessment with confidence intervals. The norms are
synthetic and clearly labeled; it is not clinical or representative.

**"Does the LLM grade or choose items?"**
No. The deterministic engine selects, times, and grades every scored item. The model receives
stored scores only and writes an optional reflection; every failure path falls back to a template.

**"What happens to my data?"**
The profile is an anonymous signed cookie. Attempts live in local SQLite. The result page and
history offer export and delete; there are no accounts, emails, or birthdates.

## Show HN draft

Title:

> Show HN: NeuroSpark IQ – visual cognitive assessment with deterministic grading

Body:

```text
Hi HN,

I built NeuroSpark IQ, a visual-first cognitive assessment. It runs five deterministic SVG puzzle
families, adapts with IRT 2PL, and reports an estimate with a 95% interval.

The part I care about most: every scored item is generated and solved by code. The optional local
model never grades, never writes an answer key, and never decides the next item. It only turns the
stored scores into a short coach note, with a deterministic template fallback.

Other details:
- Five domains: fluid reasoning, visual-spatial, pattern/sequence, working memory, speed.
- Anonymous cookie profile; no accounts, email, or birthdate.
- SQLite + Next.js + Docker; the lite stack runs without a model.
- Demo norms are clearly labeled. This is not a clinical assessment or a representative norm.

I would value feedback on the puzzle UX and whether the result screen communicates uncertainty
honestly. Source and self-host instructions are in the repo.
```

Do not post a demo link until it exists. Do not ask for stars or upvotes.

## Reddit drafts

### r/SideProject

Title:

> I built a visual cognitive assessment that never lets the LLM grade

Body:

```text
Most online IQ-style tests are either text quizzes or opaque score generators. I wanted a visual
one where the engine is inspectable: seeded SVG puzzles, independent solvers, IRT scoring, and a
95% interval.

The local model is optional. It writes a short coach note from the stored scores; it never grades
or authors a puzzle. If the model is slow or wrong, the report falls back to a deterministic
template.

Version 1 uses demo norms. I am not claiming clinical validity. I would love feedback on the mobile
flow and whether the result screen is understandable without a stats background.
```

### r/webdev

Title:

> A visual assessment app where the local LLM is never allowed to grade

Body:

```text
Technical angle: Next.js 16, React 19, SQLite/libSQL, a seeded SVG puzzle engine, IRT 2PL scoring,
and an optional Ollama model behind a single-concurrency queue.

The model is an explanation layer only. A strict Zod schema, a language guard, and a numeric guard
reject clinical phrasing and invented scores; any failure returns the template. The app runs on a
2 vCPU Docker host.

Happy to share the architecture or the queue/fallback design if useful.
```

### r/cogsci

Only post if you are asking for methodology critique and the community rules allow it. Lead with
the limitations, not the product:

```text
I built an open-source visual cognitive assessment with demo norms. I am not claiming clinical
validity or a representative sample. I would value critique of the IRT 2PL setup, the validity
screening, and the way the result screen communicates uncertainty.
```

Do not drop a link without engaging with the methodology discussion.

## X / LinkedIn thread

1. Most online IQ-style tests are text quizzes or opaque score generators. I built the opposite:
   a visual assessment where every scored item is generated and solved by code.
2. IRT 2PL, EAP, 95% intervals, demo norms, and experimental domain indices. The result screen
   shows uncertainty instead of hiding it.
3. The optional local model writes a short coach note. It never grades, never writes answer keys,
   and falls back to a deterministic template on every failure path.
4. Next.js + SQLite + Docker. The lite stack runs without a model; the full stack adds Ollama.
5. Open source, demo norms, not clinical. Feedback on the mobile flow and the methodology is
   welcome. [link]

Attach `play-390.png` and `result-390.png`. Do not use "guaranteed IQ", "diagnose", or
"clinically validated".

## Launch metrics

Track these without collecting personal data:

- 16 GitHub stars would unlock Starstruck, but stars are an outcome, not a target.
- 10 substantive pieces of feedback.
- 3 actionable issues from real users.
- 1 contributor who wants to pair on E2E or accessibility.
- Demo completion rate and report fallback rate from aggregate logs.

## Guardrails

- Never buy, trade, or ask for stars.
- Never fabricate a benchmark, a norm sample, or a clinical claim.
- One post per community; read the rules first.
- Do not ask for upvotes or use vote rings.
- Do not add fake co-authors or self-accepted Discussion answers.
- If a community says no self-promotion, respect it and ask for methodology feedback instead.
