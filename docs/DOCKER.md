# Docker Runtime

NeuroSpark IQ runs as a Next.js standalone container, a SQLite volume, and an optional Ollama
sidecar. The default stack is designed for a **2 vCPU / 4 GB RAM** host. It does not require a
cloud database or a paid model API.

## Quick start

```bash
make up          # full stack: app + SQLite + Ollama + model pull
make health      # curl /api/health
make logs        # follow web + Ollama logs
make down        # stop, preserve volumes
```

`make up` creates `.env` with a generated `APP_SECRET` if needed, then runs
`docker compose -f compose.yaml up -d --build`.

The **lite** stack skips Ollama and is suitable for CI or a 2 GB demo host:

```bash
make up-lite
make docker-test   # build, start, and health-check the lite stack
make down-lite
```

You can also run Compose directly:

```bash
docker compose -f compose.yaml up -d --build       # full
docker compose -f compose.lite.yaml up -d --build  # lite
```

### Published image

`v0.1.0` is published for `linux/amd64` and `linux/arm64`:

```bash
docker pull ghcr.io/expertoclock/neurospark-iq:0.1.0
```

The package is public and anonymous pulls work. The image is the standalone web app; it still
needs `DATABASE_URL`, `APP_SECRET`, `APP_URL`, and an Ollama endpoint when `LLM_ENABLED=true`. Use
the Compose files for a working database, migrator, and model sidecar.

## Topology

```text
frontend network
  └── web (published 127.0.0.1:3000 by default)

backend network (internal: true)
  ├── web
  ├── ollama
  └── ollama-init

egress network (outbound only)
  └── ollama
```

| Service       | Role                                                               | Limits            |
| ------------- | ------------------------------------------------------------------ | ----------------- |
| `data-init`   | Chown `app_data` to UID/GID 1001; one-shot                         | 0.1 CPU / 64 MB   |
| `db-migrate`  | Drizzle migrations + deterministic demo seed; one-shot, no network | 0.4 CPU / 256 MB  |
| `web`         | Next.js standalone, non-root `nextjs:nodejs` (1001)                | 0.8 CPU / 768 MB  |
| `ollama`      | CPU inference; no host port                                        | 1.6 CPU / 2500 MB |
| `ollama-init` | Pull `${LLM_MODEL}` if missing; one-shot, backend only             | 0.2 CPU / 256 MB  |

The CPU quotas sum to 2.4 on a 2 vCPU host. This is intentional burst oversubscription; the
container scheduler still caps the host. A strict 2.0 budget can use `1.4` Ollama + `0.6` web,
at the cost of slower inference and tighter UI headroom.

## Startup sequence

1. `data-init` chowns `/app/data`.
2. `db-migrate` applies migrations and seeds 3,600 synthetic leaderboard rows.
3. `web` starts as UID 1001 and connects to `file:/app/data/neurospark.db`.
4. `ollama` starts and becomes healthy.
5. `ollama-init` pulls the model if it is missing.

**`web` deliberately does not wait for the model pull.** It starts immediately, serves gameplay
and results with deterministic report templates, and upgrades to the local AI coach when Ollama
is ready. `/api/health` reports the database state and the LLM state (`ready` /
`model-missing` / `degraded-fallback` / `not-configured`). The probe is capped at one second; a
model outage never turns the web health check into a 503.

## Persistence and permissions

- `app_data` → `/app/data` — SQLite database, WAL, SHM, backups.
- `ollama_data` → `/root/.ollama` — pulled model weights.
- `data-init` runs as root only to chown the named volume, drops all capabilities except
  `CHOWN`, `DAC_OVERRIDE`, and `FOWNER`, and has no network.
- `db-migrate` and `web` run as **1001:1001**, including the SQLite WAL files. This is the
  safeguard against `SQLITE_READONLY`.
- `make down` preserves volumes. `docker compose down -v` deletes the database and model
  volumes; treat it as destructive.

## Networking and the model pull

Ollama is not published to the host. The only path to it is the internal `backend` network used
by `web` and `ollama-init`.

The model pull is the one case that needs internet access: the Ollama daemon downloads weights
from its registry. The daemon joins a separate outbound `egress` network, while `ollama-init`
only needs the internal backend to ask the daemon to pull. There is no inbound host port.

For a true air-gapped deployment, bake the model into a custom Ollama image at build time and
remove the `egress` network. The LFM Open License v1.0 applies to the weights; include the
license and attribution when redistributing them.

## Development mode

```bash
make dev
```

This mounts the source tree, runs `pnpm dev`, and exposes Ollama on
`127.0.0.1:${OLLAMA_DEBUG_PORT:-11435}` for debugging. The default is 11435 because a
separately installed host Ollama commonly owns 11434. The dev web container runs as root so it
can write the bind-mounted `.next` directory; do not copy that choice into the production runner.

Stop the production stack first if port 3000 is occupied (`make down`).

By default the app binds to `127.0.0.1` so it is not exposed on the LAN. To test from a phone:

```dotenv
APP_BIND=0.0.0.0
APP_URL=http://192.168.1.10:3000
```

Use the host’s actual LAN IP and a trusted network. Never expose the app or Ollama directly to
the public internet without a reverse proxy, TLS, and authentication.

## Host development with Ollama

If your `.env` is copied from `.env.example`, `OLLAMA_BASE_URL` points to
`http://ollama:11434`. The `ollama` service name resolves in Docker Compose, not
when the app runs directly on your host. For a local Ollama installation, point
the development server at its loopback address:

```bash
OLLAMA_BASE_URL=http://127.0.0.1:11434 LLM_ENABLED=true pnpm dev
```

Check that the local daemon is reachable and lists your configured `LLM_MODEL`:

```bash
curl --fail http://127.0.0.1:11434/api/tags
```

- `degraded-fallback`: Ollama is unreachable or the probe failed. Check that the
  daemon is running and `OLLAMA_BASE_URL` uses the correct host address.
- `model-missing`: Ollama answered, but the configured model is not installed.
  Pull that model (for example, `ollama pull lfm3:1.7b` for the default).

The report can fall back to its deterministic template. An Ollama failure alone
does not turn `/api/health` into a `503`; the HTTP status depends on database health.

## GPU hosts

```bash
make up-gpu
```

Requires the NVIDIA Container Toolkit. The GPU override adds a device reservation to the
`ollama` service; it does not change the web container.

## Backups and LLM benchmarks

```bash
make backup-db   # VACUUM INTO /app/data/backups, then copy to ./backups
make bench-llm   # TTFT, total time, eval count, and tokens/sec
```

`backup-db` uses SQLite’s `VACUUM INTO` so the WAL is included in a consistent snapshot. The
`./backups` directory is ignored by git. `bench-llm` requires the full stack and a pulled model;
it uses `think:false`, `num_ctx=4096`, and `num_thread=2` for a conservative benchmark; the report
route itself uses a 2048 context. See [`BENCHMARKS.md`](BENCHMARKS.md) for the measured CPU result
and its implications for the 40-second report timeout.

## Health checks

- `web`: `node -e fetch('/api/health')` every 15s, 30s start period.
- `ollama`: `ollama list` every 10s.
- `/api/health` returns 200 when SQLite is readable and writable, even if the LLM is degraded.
  It returns 503 only when the database is unhealthy.

## Troubleshooting

### `db-migrate` exits 1

```bash
docker compose -f compose.yaml logs db-migrate
```

The migrator runs with no network and invokes `node_modules/.bin` directly, so a Corepack
download or registry outage is not the cause. Check the migration SQL, the volume permissions,
and the seed script. `make migrate` retries the one-shot.

### `SQLITE_READONLY` or permission errors

Recreate the permission chain:

```bash
docker compose -f compose.yaml down
docker compose -f compose.yaml up -d --build
```

`data-init` must run before `db-migrate` and `web`. Do not run the production web container as
root or change `/app/data` ownership to a different UID.

### Model pull is slow or fails

The first pull is a ~1.1 GB model plus the Ollama image. Check disk space and `make logs`. Retry:

```bash
make pull-model
```

If the host has less than ~4 GB RAM, use `make up-lite` or switch to a smaller model:

```dotenv
LLM_MODEL=qwen3.5:0.8b
```

### Ollama runs out of memory

Reduce context or keep-alive in `compose.llm.yaml`:

```yaml
OLLAMA_KEEP_ALIVE: 2m
```

The app requests `num_ctx: 2048`; do not raise it on a 2 vCPU / 4 GB host without measuring.

### Port already in use

```dotenv
APP_PORT=3001
```

Then `make health` with `APP_PORT=3001` or update `.env` before `make up`.

### Lite versus full profiles

Compose profiles are additive and cannot remove services from a default stack. The lite path is
a separate include file (`compose.lite.yaml`), not `--profile lite`. This is deliberate: it keeps
`docker compose up -d` honest as the full stack and `make up-lite` honest as app + SQLite only.

## Image sizes

Measured locally:

- `neurospark-iq-web`: ~305 MB.
- `neurospark-iq-db-migrate`: ~1.17 GB. It carries the dev toolchain (`drizzle-kit`, `tsx`) needed
  for migrations and seeding; slimming it is a follow-up optimization, not a runtime blocker.
- `ollama/ollama:0.40.21`: pulled separately and reused.

## Security notes

- Non-root web and migrator, `no-new-privileges`, `cap_drop: ALL` except the one-shot chown.
- Ollama has no host port and no authentication; keep it on `backend`.
- Egress is outbound-only and only attached to the Ollama daemon.
- `.env` is ignored by git and Docker build context. `.env.example` contains no secret.
- Logs are size-capped JSON files. Do not add model prompts or answer keys to logs.
