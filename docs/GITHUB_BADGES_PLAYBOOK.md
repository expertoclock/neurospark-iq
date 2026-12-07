# GitHub Badges Playbook

This guide is specific to `expertoclock/neurospark-iq`. It is deliberately honest: some badges
reflect real engineering work, some are profile-level achievements that cannot be embedded in a
README, and some require other people or time. None of them are worth faking.

## First: two different things

| Thing                       | What it is                                                                                        | Can it go in the README?                      |
| --------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Workflow/status badges**  | Shields or GitHub Actions badges for CI, Docker, CodeQL, license, stack                           | Yes, when the workflow exists and is real     |
| **GitHub achievements**     | Profile badges such as Pull Shark, Quickdraw, YOLO, Pair Extraordinaire, Galaxy Brain, Starstruck | No official embed; they appear on the profile |
| **External service badges** | Codecov coverage, Lighthouse CI, GHCR pulls                                                       | Only after the service is actually configured |

Do not add a coverage or Lighthouse badge before the data exists. A broken badge is worse than no
badge.

## What this repo already has

- Public MIT repository with README, license, contributing, security, CoC, changelog, and
  architecture notes.
- 16 merged PRs, including the deterministic engine, five domain generators, IRT scoring,
  assessment API, playable UI, leaderboard, history, and AI coach report.
- CI, Docker CI, CodeQL, Lighthouse, release, publish, labeler, Dependabot, issue forms, and PR
  template.
- Lite/full Docker stacks, migrations, demo seed, model bootstrap, backup, and benchmark.
- Discussions enabled with Announcements, General, Ideas, Polls, Q&A, and Show and tell.
- Branch protection and repository settings are configured after the CI workflows are green.

## Current achievement status (2026-12-08)

| Achievement         | Status              | Evidence                                                                                                            |
| ------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Pull Shark          | Earned — base badge | 16 merged PRs; the 16-PR bronze threshold is met, but the profile still renders the base art (GitHub tiers can lag) |
| Quickdraw           | Earned              | Public profile badge                                                                                                |
| YOLO                | Earned              | Public profile badge; PR #19 also merged with zero reviews                                                          |
| Starstruck          | Not earned          | 0 stars on the repository; needs 16                                                                                 |
| Galaxy Brain        | Not earned          | Discussions are enabled; 0 accepted answers                                                                         |
| Pair Extraordinaire | Not earned          | No merged PR with a co-author yet                                                                                   |
| Public Sponsor      | Not earned          | No public GitHub Sponsors payment                                                                                   |

The profile is the source of truth. Achievements can be hidden or delayed; check
[your profile](https://github.com/expertoclock?tab=achievements) after a qualifying action.

## Remaining badges: honest next action

| Badge               | Next action                                                         | Where                              |
| ------------------- | ------------------------------------------------------------------- | ---------------------------------- |
| Starstruck          | Publish a demo and use the launch pack; 16 stars on one repo        | [`LAUNCH.md`](LAUNCH.md)           |
| Galaxy Brain        | Answer two real Q&A threads; get accepted answers                   | [`DISCUSSIONS.md`](DISCUSSIONS.md) |
| Pair Extraordinaire | Pair with a real contributor on a scoped issue and co-author the PR | Good first issues below            |
| Public Sponsor      | Sponsor a maintainer of a dependency you use, publicly              | Shortlist below                    |

## Sponsor shortlist

These maintainers have active GitHub Sponsors listings and are connected to dependencies this
project actually uses. Verify the current tiers and terms before sponsoring; pick one whose work
you rely on.

- [Colin McDonnell (`colinhacks`)](https://github.com/sponsors/colinhacks) — Zod.
- [shadcn (`shadcn`)](https://github.com/sponsors/shadcn) — shadcn/ui and the component patterns.
- [Drizzle Team (`drizzle-team`)](https://github.com/sponsors/drizzle-team) — Drizzle ORM.
- [Vitest (`vitest-dev`)](https://github.com/sponsors/vitest-dev) — Vitest.
- [Theo Browne (`t3dotgg`)](https://github.com/sponsors/t3dotgg) — Next.js ecosystem education,
  not a direct dependency.

Public Sponsor requires a **public** sponsorship; private sponsorships do not count. The smallest
tier is enough. Do not sponsor someone just for the badge if you do not value their work.

## Good first issues to create

Create these only after the launch docs are on `main`, so links resolve. Use the existing labels.

1. **`docs: document running the web app against host Ollama`**
   Labels: `documentation`, `good first issue`, `devops`.
   Scope: add a short host-dev section to `docs/DOCKER.md` showing
   `OLLAMA_BASE_URL=http://127.0.0.1:11434 pnpm dev`, explain why `.env` may point at the Docker
   hostname, and add a troubleshooting entry.

2. **`feat: add a keyboard shortcuts help sheet`**
   Labels: `ui`, `good first issue`, `accessibility`.
   Scope: a small dialog or popover listing the existing choice and N-back shortcuts, opened by
   `?` or a help button, with a focus trap and no new dependency.

3. **`test: add Playwright smoke coverage for the quick flow`**
   Labels: `tests`, `help wanted`.
   Scope: onboarding → quick mode → one answer → result, plus a 390 px and 1440 px assertion.
   Keep it in the existing CI path; this is a pairing candidate for Pair Extraordinaire.

4. **`a11y: add axe checks to onboarding and results`**
   Labels: `accessibility`, `help wanted`, `tests`.
   Scope: after the Playwright harness lands, add axe checks and fail on serious/critical issues.

Do not open the issues until the docs are merged. Pair with the contributor on #3 if they want
help; that is the honest route to Pair Extraordinaire.

## Workflow badges to display

Use the workflow badge URLs only after the corresponding workflow has passed on `main`:

```md
[![CI](https://github.com/expertoclock/neurospark-iq/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/ci.yml)
[![Docker CI](https://github.com/expertoclock/neurospark-iq/actions/workflows/docker-ci.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/docker-ci.yml)
[![CodeQL](https://github.com/expertoclock/neurospark-iq/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/codeql.yml)
[![Lighthouse](https://github.com/expertoclock/neurospark-iq/actions/workflows/lighthouse.yml/badge.svg?branch=main)](https://github.com/expertoclock/neurospark-iq/actions/workflows/lighthouse.yml)
```

Stack/license badges are static and safe:

```md
![License](https://img.shields.io/badge/license-MIT-6c5ce7)
![Next.js](https://img.shields.io/badge/Next.js-16.5-000000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed)
```

Coverage: add a Codecov badge only after the repository is connected and the upload is verified.
Lighthouse: the workflow uploads real LHCI artifacts; a public dashboard badge needs an LHCI
server or a stable external URL. Until then, link the Actions run rather than inventing a badge.

GHCR: after the first `v*.*.*` tag, make the package public and add the GHCR pulls badge if it
resolves. Never publish an image before the license and security checks are in place.

## Achievements: real thresholds

Achievements are profile-level and can change. These are the community-verified tiers at the time
of writing; verify before chasing them.

| Achievement         | Base | Bronze | Silver | Gold | How to earn it honestly                          |
| ------------------- | ---: | -----: | -----: | ---: | ------------------------------------------------ |
| Pull Shark          |    2 |     16 |    128 | 1024 | Merged PRs                                       |
| Pair Extraordinaire |    1 |     10 |     24 |   48 | Merged PRs with a `Co-authored-by:` collaborator |
| Galaxy Brain        |    2 |      8 |     16 |   32 | Accepted answers in Discussions                  |
| Starstruck          |   16 |    128 |    512 | 4096 | Stars on one repository                          |
| Quickdraw           |    1 |      — |      — |    — | Close an issue/PR within 5 minutes               |
| YOLO                |    1 |      — |      — |    — | Merge a PR without a review                      |
| Public Sponsor      |    1 |      — |      — |    — | Sponsor someone through GitHub Sponsors          |

### Pull Shark

The roadmap is already split into real PRs. You are at 16 merged PRs, so the bronze threshold is
met. The profile still shows the base badge at the time of writing; GitHub can take time to render
a new tier. Silver requires 128; that is a long-term community effort, not a reason to open tiny
PRs. Continue with one meaningful slice per PR: analytics, E2E, accessibility, launch, and the
remaining AI surfaces.

Do not open tiny PRs purely to inflate the count. Each PR should have tests, a clear scope, and a
reason to exist.

### Quickdraw

Quickdraw is a five-minute close. A legitimate example is closing a duplicate or spam issue right
after triage, with a link to the canonical issue. It is not a quality goal and should never
pressure a maintainer into closing real work prematurely.

### YOLO

YOLO requires merging without a review. For a solo maintainer, a docs typo or a trivial chores PR
can legitimately qualify. Do not use it for scoring, security, Docker, or migration changes.

### Pair Extraordinaire

Collaborate on a real PR and add the collaborator as a co-author:

```text
feat: add cube-net solver

Co-authored-by: Name <email@example.com>
```

Only use a co-author who actually contributed. The thresholds are 1 / 10 / 24 / 48 merged
co-authored PRs.

### Galaxy Brain

Discussions are enabled with a Q&A category. Answer real questions about psychometrics, Docker,
accessibility, or the puzzle engine. Accepted answers count; self-answering or voting rings do
not. Thresholds: 2 / 8 / 16 / 32. The pinned welcome post and moderation rules are in
[`DISCUSSIONS.md`](DISCUSSIONS.md).

### Starstruck

16 / 128 / 512 / 4096 stars on one repository. This is earned by making the project genuinely
useful and shareable. Never buy stars or trade stars. The launch pack, honest drafts, and demo
checklist are in [`LAUNCH.md`](LAUNCH.md).

### Public Sponsor

Sponsor another maintainer through GitHub Sponsors. This is not a repository badge and cannot be
self-awarded. `FUNDING.yml` stays disabled until the maintainer has an active Sponsors profile.

## Repository features to enable

### Discussions

Already enabled. Categories: Announcements, General, Ideas, Polls, Q&A, Show & Tell.

1. Post the pinned welcome discussion from [`DISCUSSIONS.md`](DISCUSSIONS.md).
2. Keep bug reports in Issues; use Discussions for open-ended questions and show-and-tell.

### Projects

Create a **NeuroSpark IQ** project board with columns:

- Backlog
- Ready
- In progress
- Review
- Done

Add one issue per vertical slice. Link the issue to its PR. Use phase milestones
`v0.1 Foundation`, `v0.2 Engine`, `v0.3 AI`, `v0.4 Game`, `v0.5 Analytics`, `v1.0 Launch`.

### Wiki

Keep the wiki small and link back to the repo so it does not go stale:

- Methodology and demo-norm caveats
- Docker troubleshooting
- Local model benchmarks and swaps
- Accessibility notes

The canonical docs remain `docs/`; the wiki is a short entry point.

### Releases and topics

- Tag `v0.1.0` after Phase 1 merges.
- Use the categorized release notes config.
- Topics: `nextjs`, `typescript`, `psychometrics`, `irt`, `cognitive-assessment`, `local-llm`,
  `ollama`, `docker`, `tailwindcss`, `pwa`.
- Upload `.github/social-preview.png` (1280×640) in Settings → General → Social preview.
  `.github/social-preview.svg` is the editable source; GitHub does not accept SVG for the
  social preview itself.

### Branch protection

After CI is green on `main`:

- Require a pull request before merging.
- Require status checks: `Quality`, `Docker`, `Analyze`.
- Require conversation resolution.
- Require linear history and squash merges only.
- Block force pushes and deletions.
- Delete branches after merge.

For a solo maintainer, required approvals can stay at 0. Do not require your own review; it
blocks the workflow.

## Security settings

- Enable private vulnerability reporting.
- Enable Dependabot alerts and security updates.
- Keep CodeQL and Trivy SARIF uploads enabled.
- Enable secret scanning and push protection for the public repo.
- Make GHCR package visibility public only after the license and SBOM are attached.

## Honest launch checklist

- [ ] CI, Docker CI, CodeQL, and Lighthouse are green on `main`.
- [ ] README has real screenshots, real benchmarks, and the demo-norm disclaimer.
- [ ] The playable Quick Spark flow works on a phone.
- [ ] No fake coverage, badge, benchmark, or norm claims.
- [ ] The security policy and CoC contact are current.
- [ ] Release notes and CHANGELOG match the tag.
