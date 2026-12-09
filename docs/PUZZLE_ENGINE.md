# Puzzle Engine

Every scored puzzle is generated and graded by deterministic TypeScript. The local LLM never
authors geometry, chooses a correct answer, or decides correctness.

## Core principles

1. **Seed in, item out.** A generator receives an `ItemSpec` with a seed and stable parameters.
   It must produce the same item on every run.
2. **One answer.** Every item has exactly one answer under its rule. A separate solver derives it
   without trusting the stored answer key.
3. **Semantic visuals.** The scene graph stores tokens and patterns, not hex colors. The renderer
   maps them to the active theme. Color is never the only cue.
4. **Server authority.** The client receives a prompt scene, an interaction, and options. It never
   receives the answer key, solution trace, seed, or IRT parameters during an attempt.
5. **No generated text inside puzzles.** Symbols, shapes, counts, rotations, and patterns carry the
   meaning. The only text in the UI is instructions and accessible descriptions.
6. **Version everything.** Generator output changes require a version bump; old attempts retain
   their stored snapshots.

## Scene graph

`src/lib/puzzles/core/scene.ts` defines:

- `Scene` with a view box, optional background, nodes, and an accessible description.
- `group`, `rect`, `circle`, `polygon`, and `line` nodes.
- `Fill` tokens (`violet`, `cyan`, `coral`, `amber`, `lime`, `ink`, `paper`, `muted`) with
  `solid`, `outline`, `hatch`, `dots`, or `cross` patterns.
- `Stroke` tokens, widths, and optional dashes.
- `Transform` translation, rotation, and scale.

Zod validates every scene strictly. Unknown tokens, non-finite geometry, raw HTML, and injected
SVG paths are rejected. The renderer later maps semantic tokens to CSS variables and pattern
defs, so light/dark/kids/high-contrast themes work without regenerating puzzles.

## Deterministic RNG

`core/rng.ts` uses a seeded mulberry32 stream with FNV-1a seed derivation. It supports bounds,
picking, shuffling, boolean draws, and deterministic forks. Generators must not use
`Math.random`, `Date.now`, locale, timezone, network, or browser storage.

## Contracts

`core/contracts.ts` defines strict Zod schemas for:

- Domain (`Gf`, `Gv`, `Gq`, `Gwm`, `Gs`) and generator IDs.
- Item specs: id, domain, generator, generator version, seed, parameters.
- Choice, sequence, n-back, and speed interactions.
- Answers: choice option, tile sequence, or per-trial n-back responses.
- Client payloads and server-generated items.
- Independent solver and generator interfaces.

Client payloads are `strictObject`s. An extra `answerKey`, `seed`, `difficulty`, `discrimination`,
`theta`, or solution field fails parsing.

Generated items may include a server-only `analysis` object for the independent solver. It is
never serialized into the client payload. For Gf, analysis contains the eight visible cell models,
the missing coordinate, and the six option models — never the correct option id.

## Canonicalization

`core/canonical.ts` sorts object keys, rounds numbers to three decimals, normalizes negative zero,
and rejects non-finite values. `sceneFingerprint` excludes the human description, so two visually
identical options with different aria text are still duplicates. `visualHash` provides a short
stable ID for logs and tests; visual equality uses the full fingerprint.

## Validation harness

`core/validate.ts` checks:

- The generated item and client payload parse.
- Spec id/domain/generator match the payload.
- No forbidden answer material appears anywhere in the client payload.
- The independent solver returns a valid answer.
- The solver answer equals the stored answer key.
- Choice/speed option IDs and visual fingerprints are unique, and the answer points at an option.
- Sequence answer length matches `sequenceLength`, and every tile exists.
- N-back response count matches the trial count.
- The solution trace has at least one step.

Domain generators must ship their own solver and a 10k-seed property test once implemented.

## Bank metadata

`core/bank.ts` defines the bank entry contract: item spec, difficulty `b`, discrimination `a`,
complexity, and expected seconds. The bank target is 240 items per domain (1,200 total) across
five difficulty bands. The bank is metadata only; answer keys are generated server-side when an
item is served. Served snapshots also persist the generated spec params, solver analysis, and
expected seconds, so grading is independent of later generator changes. Fisher-information
selection and domain quotas are implemented in [`docs/PSYCHOMETRICS.md`](PSYCHOMETRICS.md).

## Gf progressive matrices

`gf.matrix` is implemented in `src/lib/puzzles/gf/`.

- 3×3 matrices with one hidden cell.
- Five attributes: shape, count, rotation, fill pattern, and size.
- Each attribute has either a constant rule or a row/column sequence rule. Two or three
  attributes vary; the rest stay constant.
- Rotation is made visible on rotationally symmetric shapes by an orientation marker, never by
  color.
- Six options: the correct missing cell plus five single-attribute near-misses.
- The independent solver evaluates the serialized rule set against the eight visible models and
  counts matching options. It throws unless exactly one option matches.
- The 10k-seed test checks schema validity, six unique options, exactly one match, no client
  answer material, payload under 30 KB, and generation under 25 ms.
- XOR/union superposition is a follow-up rule variant. It is not in the current bank; the first
  slice intentionally uses rules that are visually unambiguous and independently verifiable.

## Gs processing speed

`gs.match` is implemented in `src/lib/puzzles/gs/`.

- A target glyph is matched against six options under a 12–14.4 second item budget.
- Distractors are the same base glyph with different rotations or mirror states, maximizing
  perceptual similarity.
- The independent solver compares canonical glyph models and requires exactly one exact match.
- The item carries `timeLimitMs`; the assessment API treats server elapsed time as authoritative
  and records late answers as timeouts.
- 10,000 seeds check exactly one match, six unique option scenes, no answer-key leakage, payload
  under 30 KB, and generation under 25 ms.
- A 240-item Gs bank is generated.

## Gwm working memory

`gwm.span` and `gwm.nback` are implemented in `src/lib/puzzles/gwm/`.

- Corsi-style span: 3×3–4×4 tile grid, unique glowing path, configurable presentation/gap timing,
  and exact-order recall. The presented stimulus is necessarily visible to the client; the recall
  answer is graded server-side.
- Visual N-back: 10–14 symbol trials at n = 1–3, with controlled matches and lures. The client
  receives trial scenes but never the response key.
- The span solver verifies the presented stimulus matches the server analysis and returns the
  recall sequence. The N-back solver derives responses from the symbol sequence and n.
- 10,000 seeds per generator check valid answers, match/non-match coverage, no answer-key fields
  in the client payload, payload under 30 KB, and generation under 25 ms.
- A 240-item Gwm bank is generated.
- Memory tasks are self-administered: a user who records the stimulus can replay it. This is
  documented rather than hidden; validity heuristics still flag implausible timing patterns.

## Gq visual rhythms and base-10 number patterns

`gq.sequence` is implemented in `src/lib/puzzles/gq/`.

- Visual mode: four visible glyphs with shape, count, rotation, fill, and size patterns; choose the
  fifth from four options.
- Number mode: four visible numbers rendered as base-10 rods and dots; choose the next block.
- Visual patterns use per-attribute constant or cycle rules. Number patterns use arithmetic or
  alternating steps bounded to 1–60.
- Distractors mutate one visual attribute or one number by a near-miss amount.
- The independent solver applies the serialized patterns to index 4 and requires exactly one
  matching option.
- 10,000 seeds check exactly one match, four unique option scenes, no answer-key leakage, payload
  under 30 KB, and generation under 25 ms.
- A 240-item Gq bank is generated.

## Gv folded cube nets

`gv.cube-net` is implemented in `src/lib/puzzles/gv/cube-net/`.

- Six-cell tree polyominoes are grown, folded, and rejected unless they produce six distinct cube
  faces.
- Each face carries one of six distinct oriented glyphs; the net shows them upright.
- The cube renderer draws the visible front/right/top faces with the folded face frames and
  isometric projection.
- The independent solver folds the net again and compares each option's visible face symbols
  and rotations. A distractor with one swapped or rotated visible symbol is rejected.
- Options use symbol swaps, visible-symbol rotations, and visible/hidden swaps, then deduplicate
  visible signatures.
- 10,000 seeds check exactly one match, six unique option scenes, no answer-key leakage, payload
  under 30 KB, and generation under 40 ms.
- A 120-item cube-net bank is generated separately from the rotation/mirror bank.

## Gv rotation, mirror, and silhouette

`gv.rotation` and `gv.mirror` are implemented in `src/lib/puzzles/gv/`.

- A seeded chiral polygon with 6–9 vertices is generated and rejected if it has rotational or
  mirror symmetry.
- A correct rotated or mirrored option is produced, with five near-misses from the opposite
  transformation or other rotations.
- The target is an outlined polygon with an orientation marker; options are solid silhouettes.
- The independent solver centers both point sets and tests rotational congruence (and a
  reflected variant for mirror mode) without reading the answer key.
- Rotation mode draws rotated targets and mirrored distractors; mirror mode draws reflected
  targets and rotated distractors; silhouette mode uses the rotation rule with a filled option
  presentation.
- 10,000 seeds per generator check exactly one match, six unique option scenes, no answer-key
  leakage, payload under 30 KB, and generation under 30 ms.
  Cube nets are implemented as the separate `gv.cube-net` generator described above.

## Generator status

| Generator     | Domain | Rule family                                                | Answer             | Status      |
| ------------- | ------ | ---------------------------------------------------------- | ------------------ | ----------- |
| `gf.matrix`   | Gf     | Constant and row/column sequence rules; rotation and count | Choice             | Implemented |
| `gv.rotation` | Gv     | Mental rotation, silhouette                                | Choice             | Implemented |
| `gv.mirror`   | Gv     | Mirror detection                                           | Choice             | Implemented |
| `gv.cube-net` | Gv     | Cube nets, face adjacency, orientation                     | Choice             | Implemented |
| `gq.sequence` | Gq     | Visual rhythms, base-10 number patterns                    | Choice             | Implemented |
| `gwm.span`    | Gwm    | Corsi-style tile recall                                    | Tile sequence      | Implemented |
| `gwm.nback`   | Gwm    | Visual N-back blocks                                       | Per-trial response | Implemented |
| `gs.match`    | Gs     | Timed symbol match-to-target                               | Choice             | Implemented |

`gv.rotation` may emit rotation or silhouette mode items. `gv.mirror` is a separate generator
because its independent solver tests reflection rather than pure rotation.

## AI boundary

The optional AI bonus round may select a generator, difficulty preset, and theme from a closed
allowlist. The server then generates the item, validates it with the independent solver, and only
then renders it. If the selection is invalid or unsolvable, a deterministic bonus item is used.

## Tests

Current coverage: **178 tests** — all five domain generators, the deterministic core, the IRT 2PL
psychometric engine, the assessment API, the playable client, leaderboard/history services, the
AI coach, and result-chart geometry. Property coverage is 10,000 Gf seeds, 20,000 rotation/mirror seeds, 10,000 cube-net
seeds, 10,000 Gq seeds, 10,000 span seeds, 10,000 N-back seeds, and 10,000 Gs seeds. Each domain
builds a 240-item bank (Gv has 240 rotation/mirror plus 120 cube-net items).

Wall-clock generation budgets live in `pnpm bench:puzzles`, not in the unit suite. Coverage
instrumentation and shared CI runners make per-seed timing assertions flaky; the benchmark reports
p50/p95/p99/max per generator from the real bank specs.

The API and playable client are implemented, including the demo leaderboard, attempt ledger, and
optional coach report. Scoring details are in [`docs/PSYCHOMETRICS.md`](PSYCHOMETRICS.md); the HTTP
contract is in [`docs/API.md`](API.md); UI behavior is in [`docs/UI.md`](UI.md). The next gates are
adaptive trajectory and speed/accuracy charts, plus AI hints and bonus rounds.
