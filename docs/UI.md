# Playable UI

The v1 client is a mobile-first visual assessment flow. It never receives answer keys, item
parameters, θ, or the solution trace during a test. Scenes are rendered from the semantic scene
graph; the API owns selection, timing, and grading.

## Routes

| Route           | Load                                                                 |
| --------------- | -------------------------------------------------------------------- |
| `/`             | Static product landing page                                          |
| `/onboarding`   | Client wizard; reuses an existing profile or creates one             |
| `/play/[id]`    | Server-loads the owned attempt, then hydrates the interaction client |
| `/results/[id]` | Server-loads the stored result, then renders the result ledger       |
| `/leaderboard`  | Server-rendered demo rankings with mode/age/board filters            |
| `/history`      | Server-loads the owned attempt ledger                                |

Server pages read the signed profile cookie and load the attempt directly from SQLite for first
paint. Mutations still go through the API, so origin checks, rate limits, grading, and idempotency
stay in one place.

## Interaction rules

### Choice (Gf, Gv, Gq)

- Large answer tiles: two columns on mobile, three for six options, four for four options on
  wider screens.
- Each tile renders its own scene with a number badge and a semantic accessible name.
- Number keys `1`–`6` select an option. The parent guards against double submission.
- A keyboard help button is visible on choice items. `?` opens the sheet, `Esc` closes it, and
  focus returns to the trigger.

### Speed (Gs)

- The target scene and six exact-match options render together.
- The countdown is derived from the server's `servedAt` and `timeLimitMs`.
- The server still owns the hard timeout; a one-second transport grace applies.
- On client expiry the UI submits a placeholder choice. The server records a late answer as a
  timeout and advances, so the attempt cannot deadlock.
- Calm mode disables hard timeouts. Speed items in a calm attempt are not a timed processing-speed
  score; the result screen says so.

### Span (Gwm)

- Three phases: ready → watch → recall.
- The watch phase uses the server-provided `presentationMs` and `gapMs`; reduced-motion CSS does
  not shorten those timers.
- Tiles are disabled while the path glows. During recall the user taps tiles in order and can
  clear the sequence before submitting.
- The stimulus is necessarily visible to the client for the memory animation. This is a
  self-administered memory task; the API still grades the recall server-side.

### N-back (Gwm)

- A short intro explains `N` and the trial count.
- Each symbol is shown for 2.3 s. A tap on Match or No match advances immediately; no tap counts as
  no match.
- Keys `M` and `N` mirror the two buttons.
- The response array is submitted once all trials are complete. A failed save offers a retry.

## Result ledger

- Full-scale IQ, 95% interval, percentile, tier, and the raw θ/SE.
- IQ distribution curve with the 95% interval band and a five-domain percentile radar, both with
  accessible SVG titles/descriptions and demo-norm labels.
- Demo-norm label and a non-clinical disclaimer.
- Validity banner; flags widen the interval and never change θ.
- Domain bars with intervals, marked experimental.
- Download and delete actions for the anonymous profile.
- Explicit note when calm mode was used, because speed items were untimed.

## Coach note

- The result page includes an opt-in **Coach note** card; it never loads automatically.
- `useObject` consumes the single JSON chunk from `POST /api/attempts/:id/report` with the shared
  Zod schema. The UI shows a loading state rather than claiming token-by-token streaming.
- A model report is labeled **Local AI**; the deterministic fallback is labeled **Offline summary**.
- The card renders only schema text fields, never HTML. It includes the demo disclaimer.
- If the request errors, the client automatically requests the fallback once. If that also fails,
  the card shows retry buttons for the coach and the offline summary.
- The report never changes the score, validity, or leaderboard entry.

## Leaderboard

- Server-rendered filters for mode, age group, and board (overall plus five domain indices).
- Top three podium plus a ranked list.
- Synthetic demo entries carry a visible `Demo` badge; real entries appear only after an opt-in
  attempt.
- Best-score policy per profile/mode/board; ties use percentile, then earlier entry.
- Public read route; no profile IDs or attempt IDs are exposed.
- The page states that the cohort is synthetic and the norms are demo-only.

## History

- Server-loaded attempt ledger for the signed profile, newest first.
- Completed cards show IQ, percentile, tier, duration, validity, θ/SE, and a result link.
- In-progress cards show answered/total and a resume link; abandoned runs are labeled.
- Profile chip shows age group and leaderboard preference.
- Download-data and leaderboard links; empty state links back to onboarding.
- Export includes the profile's opt-in leaderboard rows, attempts, results, responses, and
  latencies; answer keys and analysis are excluded.
- Changing the leaderboard preference on onboarding calls `PATCH /api/profiles/me`, which removes
  entries on opt-out and backfills the best attempt on opt-in.

## Visual system

- Existing paper/surface/ink tokens with violet, cyan, coral, lime, and amber accents.
- Semantic scene fills use `solid`, `outline`, `hatch`, `dots`, or `cross`; color is never the only
  cue.
- The same scene graph renders in light, OS dark, and kids palettes. Kids mode is stored in
  `localStorage` after onboarding; the OS colour scheme drives dark mode.
- Option scenes use a UI-only zoom so small generated glyphs stay readable without changing
  generator versions or scoring.
- The Gq sequence strip uses a wider crop; the Gf matrix stays square.

## Accessibility

- Every scene SVG has `<title>` and `<desc>` and `role="img"`.
- Answer buttons have semantic labels; span tiles announce row/column and selection order.
- Keyboard shortcuts exist for choice and N-back. Focus moves to the item heading after each new
  puzzle.
- Live regions announce phase changes, timer expiry, progress notices, and save failures.
- `prefers-reduced-motion` removes transitions but keeps the working-memory presentation timing.
- Pinch zoom is not disabled; primary CTAs are at least 56 px tall; answer tiles are at least
  96 px on mobile where the interaction allows.
- No flashing above 3 Hz.

## Verified manually

- Desktop onboarding, Gs speed, Gf matrix, Gv silhouette, Gq sequence, span, N-back, and result
  screens in Chromium.
- 320 px onboarding screenshot with no horizontal overflow.
- Full 12-item quick flow completed; result persisted and rendered.
- Replayed and stale-item behavior exercised through the API and route tests.
- Profile delete cleared the cookie and removed access to the attempt.
- Leaderboard and history verified at 390 and 1440 px with a real opt-in attempt; no horizontal
  overflow.
- Coach note verified end-to-end at 390 px with the live `lfm3:1.7b` model, and at 320, 390, and
  1440 px with the template fallback; no horizontal overflow.
- Launch screenshots captured from a real 12-item run: 116, 86th percentile, 1m53s, valid timing,
  9/12 correct. The set is in [`screenshots/`](screenshots/).
- Playwright covers landing, onboarding, one answered item, the public leaderboard, a completed
  result, and the keyboard help dialog at 390 and 1440 px. Axe reports zero serious/critical issues
  on onboarding and results.
- Leaderboard and history also checked at 320 px with no horizontal overflow.
- Opt-out removed all six real leaderboard rows; opt-in backfilled the best completed attempt;
  profile deletion cascaded attempts, items, and leaderboard rows.
- The public leaderboard displayed the real entry alongside marked synthetic entries.

## Known gaps

- Playwright covers the smoke flow and axe; it does not yet exercise every puzzle interaction.
- No sound toggle or synthesized audio yet.
- No AI hints or optional AI bonus round yet; the coach note is the only model surface.
- No PWA install flow yet.
- No gauge, adaptive-trajectory, or speed/accuracy charts yet; history and the leaderboard are the
  first analytics surfaces.
- High-contrast mode is not a separate toggle; kids and OS-dark palettes are implemented.
- Calm-mode speed items need a product decision: exclude them or label the domain as untimed.
