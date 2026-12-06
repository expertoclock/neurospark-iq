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
- Real merged PRs for the foundation, data layer, and Docker runtime.
- CI, Docker CI, CodeQL, Lighthouse, release, publish, labeler, Dependabot, issue forms, and PR
  template.
- Lite/full Docker stacks, migrations, demo seed, model bootstrap, backup, and benchmark.
- Branch protection and repository settings are configured after the CI workflows are green.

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

The roadmap is already split into real PRs. Continue with one meaningful slice per PR: puzzle
core, five domain generators, IRT engine, assessment API, LLM provider, AI reports, onboarding,
game shell, accessibility, results, coach report, share/history, leaderboard, E2E, launch.
At 16 merged PRs the bronze tier is legitimate. At 128 it becomes a long-term community effort.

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

Enable Discussions and create Q&A categories. Answer real questions about psychometrics, Docker,
accessibility, or the puzzle engine. Accepted answers count; self-answering or voting rings do
not. Thresholds: 2 / 8 / 16 / 32.

### Starstruck

16 / 128 / 512 / 4096 stars on one repository. This is earned by making the project genuinely
useful and shareable. Never buy stars or trade stars. A good launch post, a clear README, and a
working demo are the honest path.

### Public Sponsor

Sponsor another maintainer through GitHub Sponsors. This is not a repository badge and cannot be
self-awarded. `FUNDING.yml` stays disabled until the maintainer has an active Sponsors profile.

## Repository features to enable

### Discussions

1. Settings → General → Features → Discussions.
2. Categories: Announcements, Q&A, Show & Tell, Ideas, Polls.
3. Welcome post: what the project is, what is honest about the norms, and where to ask questions.
4. Keep bug reports in Issues; use Discussions for open-ended questions and show-and-tell.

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
