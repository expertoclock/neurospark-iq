# Assessment API

The v1 API is a set of Next.js route handlers that create an anonymous profile, run an adaptive
attempt, grade each answer server-side, and persist the final score. Answer keys never leave the
server during an attempt.

## Routes

| Method   | Path                        | Origin check | Rate limit             |
| -------- | --------------------------- | ------------ | ---------------------- |
| `POST`   | `/api/profiles`             | yes          | 10 / 10 min per client |
| `GET`    | `/api/profiles/me`          | no           | 120 / min per profile  |
| `PATCH`  | `/api/profiles/me`          | yes          | 30 / hour per profile  |
| `DELETE` | `/api/profiles/me`          | yes          | 3 / hour per profile   |
| `GET`    | `/api/profiles/me/export`   | no           | 5 / hour per profile   |
| `POST`   | `/api/attempts`             | yes          | 12 / hour per profile  |
| `GET`    | `/api/attempts`             | no           | 60 / min per profile   |
| `GET`    | `/api/attempts/:id`         | no           | 240 / min per profile  |
| `POST`   | `/api/attempts/:id/answers` | yes          | 120 / min per profile  |
| `POST`   | `/api/attempts/:id/report`  | yes          | 10 / hour per profile  |
| `GET`    | `/api/leaderboard`          | no           | 120 / min per client   |

Profile creation also has a global ceiling of 300 requests per 10 minutes. Rate limits are
in-memory and assume one app process. Behind a reverse proxy, forward `X-Forwarded-For` and make
sure the proxy overwrites it; without a forwarded address, clients share the fallback bucket.

## Anonymous session

`POST /api/profiles` returns the profile and sets the `nsiq_profile` cookie:

- HMAC-SHA256 signed value `v1.<uuid>.<signature>`.
- `HttpOnly`, `SameSite=Lax`, `Path=/`, one-year `Max-Age`.
- `Secure` when `APP_URL` or the request URL uses HTTPS.
- Signed with `APP_SECRET`; the route returns a configuration error when it is missing.

Request:

```json
{
  "nickname": "Nova 07",
  "avatar": "nova",
  "ageGroup": "adults",
  "leaderboardOptIn": false
}
```

`nickname` is optional (1–20 letters, numbers, spaces, hyphens, or underscores). When omitted, a
label is derived from the avatar and profile id. Kids profiles always store
`leaderboardOptIn = false`.

`GET /api/profiles/me` returns the profile. `PATCH /api/profiles/me` accepts
`{"leaderboardOptIn": true|false}`; turning it off deletes the profile's leaderboard rows,
turning it on backfills the best completed attempt for each mode. Kids profiles cannot opt in.
`DELETE /api/profiles/me` cascades attempts, items, and leaderboard rows, then clears the cookie.
`GET /api/profiles/me/export` returns the profile, attempts, results, responses, latencies, and
opt-in leaderboard rows as a downloadable JSON file; it excludes answer keys, analysis, and
solution traces.

## Attempt lifecycle

Start:

```http
POST /api/attempts
Content-Type: application/json
Origin: http://localhost:3000
Cookie: nsiq_profile=...

{"mode":"standard","calmMode":false}
```

Response:

```json
{
  "attempt": {
    "id": "…",
    "mode": "standard",
    "status": "in_progress",
    "calmMode": false,
    "startedAt": 1796590000000,
    "completedAt": null,
    "totalItems": 25,
    "answeredItems": 0
  },
  "item": {
    "id": "attempt-item-uuid",
    "ordinal": 0,
    "servedAt": 1796590000000,
    "payload": {
      "id": "gq-bank-0001",
      "domain": "Gq",
      "generator": "gq.sequence",
      "instructions": "sequence.find-next",
      "scene": { "…": "…" },
      "interaction": { "kind": "choice", "options": ["…"] }
    }
  },
  "result": null
}
```

The payload contains scenes, options, interaction metadata, and timing only. It never contains
`answerKey`, `analysis`, `solutionTrace`, item difficulty/discrimination, θ, or the seed.

Answer:

```http
POST /api/attempts/<attemptId>/answers
Content-Type: application/json
Origin: http://localhost:3000
Cookie: nsiq_profile=...

{
  "itemId": "attempt-item-uuid",
  "response": { "kind": "choice", "optionId": "option-3" },
  "clientLatencyMs": 4200
}
```

The response is the next state plus a feedback envelope:

```json
{
  "attempt": { "answeredItems": 1, "…": "…" },
  "item": { "id": "next-attempt-item-uuid", "…": "…" },
  "result": null,
  "feedback": { "accepted": true, "timedOut": false, "idempotent": false }
}
```

The API does not reveal whether an in-progress answer was correct. The final answer returns
`result` and `item: null`.

`GET /api/attempts/:id` rehydrates the current item after a refresh. Completed attempts return the
stored result. `GET /api/attempts` returns the owned attempt ledger, newest first, with mode,
status, timestamps, IQ/percentile/tier, validity, θ/SE, and answered/total counts; it does not
include item payloads or answer keys.

## Grading and idempotency

- Every answer is validated against the stored interaction shape, then graded by the domain's
  independent solver and compared with the stored answer key. A failed stored-key self-check is a
  server error, not a client error.
- Writes run in a SQLite transaction. An in-process per-attempt lock serializes duplicate
  submissions; the second request returns the stored state with `idempotent: true` and does not
  advance the attempt.
- Answering a future item returns `409 out_of_order`. A closed attempt returns
  `409 attempt_closed`.
- Adaptive selection uses full-scale EAP θ and the mode's domain quotas. The served item snapshot
  stores the generated spec params, analysis, answer key, item parameters, and expected seconds.

## Server-authoritative timing

`servedAt` is set by the server when the item is created. On answer, latency is
`now - servedAt`; the client-reported value is only stored for analytics and is capped at the
server value.

- Timed items (`timeLimitMs`, currently Gs) allow a 1-second transport grace.
- A late answer is recorded as `{ "kind": "timeout" }`, scored incorrect, and the attempt advances.
  The submitted answer content is not graded.
- Calm mode disables hard timeout enforcement. A calm-mode attempt that includes a speed item
  should not be interpreted as a timed processing-speed score; the UI should exclude speed items
  or label the result accordingly.
- The final validity screen can widen confidence intervals for rushed, late, or incomplete
  attempts. It never changes θ.

## Result

```json
{
  "attempt": { "status": "completed", "…": "…" },
  "item": null,
  "result": {
    "theta": 1.24,
    "se": 0.31,
    "iq": 119,
    "ciLow": 109,
    "ciHigh": 128,
    "percentile": 89.2,
    "agePercentile": 89.2,
    "tier": "gold",
    "validity": "valid",
    "validityFlags": [],
    "domains": {
      "Gf": {
        "index": 121,
        "ciLow": 96,
        "ciHigh": 141,
        "percentile": 91.2,
        "items": 5,
        "correct": 5
      }
    },
    "domainsExperimental": true,
    "norms": { "version": "demo-2026-12", "isDemo": true, "source": "demo:fixed-normal-100-15" },
    "engineVersion": "2pl-eap-v1",
    "itemParameterVersion": "synthetic-bank-v1",
    "durationMs": 512000,
    "answered": 25,
    "correct": 18,
    "disclaimer": "Demo norms only. This is not a clinical assessment or diagnosis."
  }
}
```

Full-scale θ is primary. Domain values are experimental indices with visible intervals, not five
independent IQs. See [`PSYCHOMETRICS.md`](PSYCHOMETRICS.md).

## Leaderboard

`GET /api/leaderboard` is public and returns a filtered demo-cohort ranking:

```http
GET /api/leaderboard?mode=standard&ageGroup=all&domain=overall&limit=25
```

- `mode`: `quick`, `standard`, or `deep`.
- `ageGroup`: `all`, `kids`, `teens`, `adults`, or `seniors`.
- `domain`: `overall` or `Gf`/`Gv`/`Gq`/`Gwm`/`Gs`.
- `limit`: 5–100; default 25.

Overall boards rank `iq`; domain boards rank `domainIndex`. Ties break on percentile, then earlier
`createdAt`. Synthetic demo rows carry `isSynthetic: true`. Real rows are written only for profiles
that opt in, and only the best score per profile/mode/board is kept. Responses include rank,
nickname, avatar, age group, mode, board, IQ/percentile/tier, domain index/percentile when
relevant, and the synthetic flag. Profile IDs and attempt IDs are not exposed.

The response also includes `total` (all matching rows, not just the returned page) and
`isDemo: true`. Leaderboard data is clearly demo data; do not present it as a representative norm
sample.

## AI coach report

`POST /api/attempts/:id/report` returns a short structured coach note for a completed, owned
attempt.

```http
POST /api/attempts/<attemptId>/report
Content-Type: application/json
Origin: http://localhost:3000
Cookie: nsiq_profile=...

{"fallback": false}
```

- The request body is required JSON (`Content-Type: application/json`); send `{}` for the normal
  path, or `{"fallback": true}` to force the deterministic template.
- The response is a text stream containing one JSON object matching the strict report schema
  (headline, summary, 1–3 strengths, focus, practice, tone, source, disclaimer).
- The server adds `source` (`llm` or `template`) and the exact demo disclaimer.
- The route uses `streamText + Output.object` with the local Ollama provider. The stream is
  emitted after the model completes; the UI shows a loading state.
- The queue is FIFO/single-concurrency with a 40-second budget and a 45-second route allowance.
- **Expected failures never return a 429 or an empty body.** LLM disabled, soft rate limit, queue
  full, timeout, schema failure, unsafe language, and provider errors all return the template
  with `source: "template"`.
- The AI event log stores status, source, model, latency, queue wait, and token counts; it stores
  no prompts or generated text.
- Model settings, prompt data, the language guard, and measured latency are documented in
  [`LLM.md`](LLM.md).

## Errors

```json
{
  "error": { "code": "out_of_order", "message": "This is not the current item." },
  "requestId": "…"
}
```

| Status | Codes                                                       |
| ------ | ----------------------------------------------------------- |
| 400    | `invalid_request`, `invalid_json`, `invalid_response`       |
| 401    | `unauthorized`                                              |
| 403    | `origin_rejected`                                           |
| 404    | `not_found`                                                 |
| 409    | `out_of_order`, `attempt_closed`, `attempt_incomplete`      |
| 413    | `payload_too_large`                                         |
| 415    | `unsupported_media_type`                                    |
| 429    | `rate_limited` (includes `Retry-After`)                     |
| 500    | `internal_error`, `server_configuration`, `invalid_attempt` |

Every response includes `X-Request-Id` and `Cache-Control: no-store`. Five-hundred responses use a
generic message; details go to the server log only.

## Security and privacy

- Mutating routes require a matching `Origin`. Cross-site requests are rejected before any write.
- Requests are limited to 64 KB of JSON.
- Logs are pino JSON with a request id. Cookies, authorization headers, bodies, nicknames, IPs,
  answer keys, and prompts are never logged.
- The profile cookie is the only identity. There are no accounts, emails, or birthdates.
- Exports and deletes cover all profile-owned data.

## Single-process assumptions

The rate limiter, per-attempt lock, and SQLite writer all assume one app process. Do not run
multiple replicas without replacing the in-memory limiter/lock and redesigning the write path.

## Example flow

```bash
curl -sS -c /tmp/nsiq-cookies.txt \
  -H 'Origin: http://localhost:3000' \
  -H 'Content-Type: application/json' \
  -d '{"avatar":"nova","ageGroup":"adults"}' \
  http://localhost:3000/api/profiles

curl -sS -b /tmp/nsiq-cookies.txt \
  -H 'Origin: http://localhost:3000' \
  -H 'Content-Type: application/json' \
  -d '{"mode":"quick"}' \
  http://localhost:3000/api/attempts
```
