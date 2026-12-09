# Git and release workflow

The repository uses a two-branch release model with short-lived topic branches. It is intentionally
smaller than Git Flow: `main` is the development trunk, `production` is the release branch, and
deployments are immutable tags and container images, not long-lived deployment branches.

## Branches

| Branch       | Purpose                                   | Source                            | Merge style |
| ------------ | ----------------------------------------- | --------------------------------- | ----------- |
| `main`       | Development trunk and default branch      | `feat/*`, `fix/*`, `docs/*`, etc. | Squash PR   |
| `production` | Release-ready code and deployment lineage | `main` or `hotfix/*` only         | Squash PR   |
| `feat/*`     | New behavior                              | `main`                            | Squash PR   |
| `fix/*`      | Bug fix                                   | `main`                            | Squash PR   |
| `docs/*`     | Documentation                             | `main`                            | Squash PR   |
| `ci/*`       | Automation and tooling                    | `main`                            | Squash PR   |
| `test/*`     | Test-only work                            | `main`                            | Squash PR   |
| `chore/*`    | Maintenance                               | `main`                            | Squash PR   |
| `hotfix/*`   | Urgent production fix                     | `production`                      | Squash PR   |

Delete topic branches after merge. Never push directly to `main` or `production`; both are
protected by rulesets.

## Why there is no permanent `dev` branch

`main` is already the integration trunk: every topic branch targets it, and every merge runs the full
quality gate. A permanent `dev` branch would duplicate `main`, create two sources of truth, and force
an extra promotion step for every change. Use short-lived `feat/*` branches for development and
`main` for integration.

The same applies to deployment branches. Deployment is a tagged artifact, not a branch. If a staging
or production host is added later, use GitHub Environments with approvals and deploy from `main` or
from a release tag.

## Feature flow

```bash
git switch main
git pull --ff-only
git switch -c feat/my-change

# work, commit, push
git push -u origin feat/my-change

gh pr create --base main --head feat/my-change
```

The PR must pass Quality, Docker, Analyze, Lighthouse audit, Dependency review, and E2E. Squash
merge and delete the branch.

## Production promotion

Promote `main` to `production` only after `main` is green. The promotion PR must come from `main`,
carry the `release` label, and start with `release:`.

```bash
gh pr create \
  --base production \
  --head main \
  --title "release: v0.2.0" \
  --body-file /tmp/opencode/release-pr.md \
  --label release
```

The `Production source` check enforces the source branch and title. The production ruleset requires
the same quality gate plus that check.

After the squash merge:

```bash
git switch production
git pull --ff-only
git tag -a v0.2.0 -m "v0.2.0"
git push origin v0.2.0
```

The Release and Publish container workflows both verify that the tagged commit is an ancestor of
`production`. A tag pushed from `main` or a topic branch will fail those workflows.

## Hotfix flow

```bash
git switch production
git pull --ff-only
git switch -c hotfix/short-description

# fix, test, commit, push
gh pr create \
  --base production \
  --head hotfix/short-description \
  --title "hotfix: short description" \
  --label release
```

After the production merge, backport the fix to `main` with a normal `fix/*` PR or cherry-pick.
Then tag a patch release from `production` (`v0.2.1`).

## Releases and deployment

- Tags use SemVer: `vX.Y.Z`.
- Tags are created only on `production`.
- The release workflow creates the GitHub release; the container workflow publishes
  `ghcr.io/expertoclock/neurospark-iq`.
- `CHANGELOG.md` must match the tag.
- A public hosted demo is still pending. When it exists, use GitHub Environments for staging and
  production rather than adding environment branches.

## Required checks

| Check               | Workflow            | Applies to                 |
| ------------------- | ------------------- | -------------------------- |
| `Quality`           | `ci.yml`            | `main`, `production` PRs   |
| `E2E`               | `ci.yml`            | `main`, `production` PRs   |
| `Docker`            | `docker-ci.yml`     | `main`, `production` PRs   |
| `Analyze`           | `codeql.yml`        | `main`, `production` PRs   |
| `Lighthouse audit`  | `lighthouse.yml`    | `main`, `production` PRs   |
| `Dependency review` | `ci.yml`            | Pull requests              |
| `Production source` | `branch-policy.yml` | PRs targeting `production` |

## Rules

- Conventional Commits; squash merge only; linear history.
- No direct pushes, force pushes, or branch deletion on `main`/`production`.
- One scoped slice per PR; ~400 changed lines needs a reason.
- Tags are immutable. Never move or delete a published release tag.
- Do not rewrite public history.
- Never commit `.env`, databases, model weights, backups, tokens, or personal data.
