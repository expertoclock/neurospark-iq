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
item is served. Preselection and 2PL Fisher-information selection land with the IRT engine.

## Planned generators

| Generator     | Domain | Rule family                                                                | Answer             |
| ------------- | ------ | -------------------------------------------------------------------------- | ------------------ |
| `gf.matrix`   | Gf     | Constant, progression, Latin-square, XOR/union, rotation, count arithmetic | Choice             |
| `gv.rotation` | Gv     | Mental rotation, mirror detection, silhouette                              | Choice             |
| `gv.cube-net` | Gv     | Cube nets, face adjacency, orientation                                     | Choice             |
| `gq.sequence` | Gq     | Visual rhythms, base-10 number patterns                                    | Choice             |
| `gwm.span`    | Gwm    | Corsi-style tile recall                                                    | Tile sequence      |
| `gwm.nback`   | Gwm    | Visual N-back blocks                                                       | Per-trial response |
| `gs.match`    | Gs     | Timed symbol match-to-target                                               | Choice             |

`gv.mirror` is reserved as a separate generator ID for mirror-only items if the combined
rotation/mirror generator grows too large.

## AI boundary

The optional AI bonus round may select a generator, difficulty preset, and theme from a closed
allowlist. The server then generates the item, validates it with the independent solver, and only
then renders it. If the selection is invalid or unsolvable, a deterministic bonus item is used.

## Tests

Current core coverage: 42 tests across RNG determinism, canonicalization, strict contracts,
answer-material rejection, duplicate-option detection, solver disagreement, sequence/n-back
validation, and bank metadata.

The next gate is 10k-seed property testing per generator: exactly one answer, unique options,
valid scene schema, finite geometry, no color-only differences, payload under 30 KB, and
generation under 10 ms on the target budget.
