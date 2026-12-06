# Psychometrics

NeuroSpark IQ scores every item with deterministic item response theory (IRT). The language
model never grades, selects a correct answer, or changes a score. This document describes the v1
model, its assumptions, and the claims it does **not** support.

## Scope and honesty

- v1 uses **demo norms**, not a representative norm sample.
- Scores are estimates with uncertainty. They are not diagnoses and must not be used for medical,
  educational-placement, hiring, or eligibility decisions.
- Full-scale θ is the primary score. The five domain indices are experimental and carry visible
  uncertainty.
- Item parameters in the current bank are synthetic, complexity-derived priors. They have not been
  calibrated on response data.

## 2PL model

Each item has discrimination `a` and difficulty `b`. For ability θ:

```text
P(θ) = 1 / (1 + exp(-a(θ - b)))
```

Fisher information is:

```text
I(θ) = a² P(θ) (1 - P(θ))
```

The bank stores `a` in `[0.7, 2.0]` and `b` in `[-2.5, 2.5]`. The engine rejects
non-positive discrimination, non-finite values, and difficulties outside `[-6, 6]`.

## Ability estimation

Ability is estimated by expected a posteriori (EAP) on a fixed quadrature grid:

| Setting        | Value                                |
| -------------- | ------------------------------------ |
| Grid           | −4.0 to 4.0 in 0.1 steps (81 points) |
| Prior          | Normal(0, 1)                         |
| Point estimate | Posterior mean                       |
| Standard error | Posterior standard deviation         |
| 95% interval   | `θ̂ ± 1.96 × SE`, clamped to the grid |

The implementation works in log space (`log prior + Σ log likelihood`) and normalizes with the
log-sum-exp trick. With no responses, the result is the prior. Extreme patterns (all correct or
all incorrect) remain finite because the prior regularizes the posterior.

Ability, SE, and the ability interval are stored unrounded. Rounding happens only when converting
to the integer IQ scale for display and persistence.

## Adaptive selection

Test modes use fixed domain quotas:

| Mode     | Items |  Gf |  Gv |  Gq | Gwm |  Gs |
| -------- | ----: | --: | --: | --: | --: | --: |
| Quick    |    12 |   3 |   3 |   2 |   2 |   2 |
| Standard |    25 |   5 |   5 |   5 |   5 |   5 |
| Deep     |    40 |   8 |   8 |   8 |   8 |   8 |

For each served item:

1. Exclude items already used in the attempt and domains whose quota is exhausted.
2. Rank eligible items by Fisher information at the current EAP θ̂.
3. Sample uniformly from the top five (seeded per attempt).
4. Serve only the scene, options, interaction metadata, and timing. Item parameters and θ stay
   server-side during the test.

The top-five jitter reduces item exposure while remaining deterministic for a fixed attempt seed.
The current engine does not implement cross-attempt exposure control, item pooling, or content
balancing beyond domain quotas.

## Server-authoritative timing

The assessment API stores `servedAt` when an item is created and computes latency on submission.
Timed items allow a one-second transport grace. A late answer is recorded as a timeout, scored
incorrect, and does not have its content graded. Calm mode disables the hard timeout, so calm-mode
speed items must not be interpreted as a timed processing-speed score. See
[`API.md`](API.md) for the endpoint contract.

## Scoring and reporting

- **Full-scale θ:** all scored responses pooled under one 2PL dimension, then EAP.
- **Domain indices:** a separate EAP using only that domain's items. They are labeled
  `experimental` and are not five independent IQs.
- **Demo norms:** Normal(100, 15) for every age group and domain, version `demo-2026-12`,
  `isDemo = true`.
- **IQ:** `100 + 15 × θ̂`.
- **95% IQ interval:** transform the ability interval linearly, then clamp to `[40, 160]`.
- **Percentile:** `100 × Φ(θ̂)`, clamped to `[0.1, 99.9]`.
- **Tier:** the shared tier thresholds in `src/lib/constants.ts`.

Every completed attempt stores the engine version (`2pl-eap-v1`), item-parameter version
(`synthetic-bank-v1`), and norm version (`demo-2026-12`).

The pooled full-scale model assumes a single dominant ability dimension. That is a deliberate v1
simplification; a five-factor or bifactor model would require calibration data the project does
not have.

## Validity screening

Validity flags widen confidence intervals; they never move θ. The v1 flags are:

| Flag                  | Trigger                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `rushed`              | At least 6 answers totaling under 15% of expected item time (the item limit for timed items) |
| `time-limit-exceeded` | Server-observed latency exceeds the item limit by more than 1.5 s                            |
| `incomplete`          | Fewer answers than the selected mode requires                                                |

Levels and standard-error multipliers:

| Level   | Multiplier |
| ------- | ---------: |
| valid   |       1.00 |
| caution |       1.25 |
| low     |       1.50 |

These are transparent screening heuristics, not fraud detection. Memory tasks are
self-administered: a user who records the stimulus can replay it. The UI must not imply that a
validity flag proves deliberate manipulation.

## Test coverage

The psychometrics suite checks:

- Known 2PL probabilities and information values.
- EAP recovery from simulated responses, SE shrinkage, and extreme patterns.
- Deterministic, no-repeat CAT sessions with exact domain quotas.
- Demo-norm labeling, IQ/percentile/tier conversion, and CI bounds.
- Validity flags widen CIs while leaving θ unchanged.
- Rejection of duplicate, oversized, and malformed submissions.

## References

- Birnbaum, A. (1968). Some latent trait models and their use in inferring an examinee's ability.
  In F. M. Lord & M. R. Novick, _Statistical Theories of Mental Test Scores_. Addison-Wesley.
- Bock, R. D., & Mislevy, R. J. (1982). Adaptive EAP estimation of ability in a microcomputer
  environment. _Applied Psychological Measurement, 6_(4), 431–444.
- Embretson, S. E., & Reise, S. P. (2000). _Item Response Theory for Psychologists_. Erlbaum.
- Lord, F. M. (1980). _Applications of Item Response Theory to Practical Testing Problems_.
  Erlbaum.
- Weiss, D. J. (1982). Improving measurement quality and efficiency with adaptive testing.
  _Applied Psychological Measurement, 6_(4), 473–492.
