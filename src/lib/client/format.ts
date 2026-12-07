import { DOMAINS, TEST_MODES, TIERS, type AgeGroup, type TestModeId } from '@/lib/constants';
import type { DomainCode, InstructionKey } from '@/lib/puzzles/core/contracts';
import type { ValidityFlag, ValidityLevel } from '@/lib/psychometrics/validity';

export const INSTRUCTION_COPY: Record<
  InstructionKey,
  { readonly title: string; readonly hint: string }
> = {
  'matrix.find-missing': {
    title: 'Find the missing piece',
    hint: 'Read the rule across rows and columns.',
  },
  'rotation.find-match': {
    title: 'Find the rotated match',
    hint: 'Same shape, turned — not mirrored.',
  },
  'mirror.find-match': {
    title: 'Find the mirror image',
    hint: 'Reflect the target, do not rotate it.',
  },
  'silhouette.find-match': {
    title: 'Find the silhouette',
    hint: 'Same outline, rotated — not mirrored.',
  },
  'cube.net-match': {
    title: 'Which cube folds out?',
    hint: 'Fold the net in your mind.',
  },
  'sequence.find-next': {
    title: 'What comes next?',
    hint: 'Track each visual rhythm to the fifth slot.',
  },
  'span.recall': {
    title: 'Replay the glow',
    hint: 'Watch the path, then tap it back in order.',
  },
  'nback.respond': {
    title: 'Match N back',
    hint: 'Tap Match when the symbol repeats from N trials ago.',
  },
  'speed.find-match': {
    title: 'Find the exact match',
    hint: 'Same shape, rotation, and mirror state.',
  },
};

export function domainMeta(code: DomainCode) {
  return DOMAINS.find((domain) => domain.code === code) ?? DOMAINS[0];
}

export function modeMeta(mode: TestModeId) {
  return TEST_MODES.find((candidate) => candidate.id === mode) ?? TEST_MODES[0];
}

export function tierLabel(tier: string): string {
  return TIERS.find((candidate) => candidate.id === tier)?.label ?? 'Unranked';
}

export function formatSeconds(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1_000));
  return `${seconds}s`;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1_000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, '0')}s` : `${seconds}s`;
}

const TIMESTAMP_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function formatTimestamp(ms: number): string {
  return TIMESTAMP_FORMATTER.format(new Date(ms));
}

export function ageGroupLabel(ageGroup: AgeGroup | 'all'): string {
  switch (ageGroup) {
    case 'all':
      return 'All ages';
    case 'kids':
      return 'Kids';
    case 'teens':
      return 'Teens';
    case 'adults':
      return 'Adults';
    case 'seniors':
      return 'Seniors';
  }
}

export function formatPercentileLabel(percentile: number): string {
  if (percentile >= 99) {
    return '99+ percentile';
  }

  if (percentile <= 1) {
    return '<1 percentile';
  }

  const rounded = Math.round(percentile);
  const mod100 = rounded % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? 'th'
      : rounded % 10 === 1
        ? 'st'
        : rounded % 10 === 2
          ? 'nd'
          : rounded % 10 === 3
            ? 'rd'
            : 'th';

  return `${rounded}${suffix} percentile`;
}

export const VALIDITY_COPY: Record<ValidityLevel, { title: string; body: string }> = {
  valid: {
    title: 'Timing looked consistent',
    body: 'No timing or completion flags were raised. The interval shown is the model estimate.',
  },
  caution: {
    title: 'Confidence widened',
    body: 'One or more timing flags were raised, so the interval shown is wider. The estimate itself was not changed.',
  },
  low: {
    title: 'Low-confidence attempt',
    body: 'This attempt was incomplete or answered outside the item limits. The estimate is shown with a wider interval and should be read cautiously.',
  },
};

export const VALIDITY_FLAG_COPY: Record<ValidityFlag, string> = {
  rushed: 'Answers were much faster than the expected pace.',
  'time-limit-exceeded': 'At least one timed item was answered after its limit.',
  incomplete: 'The attempt did not include every planned item.',
};

export function kidFriendlyMode(mode: TestModeId): string {
  return modeMeta(mode).label;
}
