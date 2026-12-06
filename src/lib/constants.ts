export const SITE = {
  name: 'NeuroSpark IQ',
  tagline: 'Think in pictures.',
  description:
    'A visual, adaptive cognitive assessment with a deterministic puzzle engine and a small local AI coach.',
  url: 'http://localhost:3000',
} as const;

export const DOMAINS = [
  {
    code: 'Gf',
    label: 'Fluid Reasoning',
    shortLabel: 'Shape Logic',
    description: 'Find the rule inside progressive visual matrices.',
    accent: 'violet',
  },
  {
    code: 'Gv',
    label: 'Visual-Spatial',
    shortLabel: 'Space Scout',
    description: 'Rotate, mirror, fold, and match shapes in your mind.',
    accent: 'cyan',
  },
  {
    code: 'Gq',
    label: 'Pattern & Sequence',
    shortLabel: 'Pattern Path',
    description: 'Decode visual rhythms and number patterns.',
    accent: 'amber',
  },
  {
    code: 'Gwm',
    label: 'Working Memory',
    shortLabel: 'Memory Glow',
    description: 'Hold a glowing sequence in mind and replay it.',
    accent: 'coral',
  },
  {
    code: 'Gs',
    label: 'Processing Speed',
    shortLabel: 'Quick Match',
    description: 'Spot the matching symbol before the clock runs out.',
    accent: 'lime',
  },
] as const;

export type DomainCode = (typeof DOMAINS)[number]['code'];

export const AGE_GROUPS = ['kids', 'teens', 'adults', 'seniors'] as const;

export type AgeGroup = (typeof AGE_GROUPS)[number];

export const TEST_MODES = [
  {
    id: 'quick',
    label: 'Quick Spark',
    items: 12,
    minutes: 4,
    description: 'A fast read on how you think.',
  },
  {
    id: 'standard',
    label: 'Standard Assessment',
    items: 25,
    minutes: 10,
    description: 'Balanced coverage across all five domains.',
  },
  {
    id: 'deep',
    label: 'Deep Cognitive Pro',
    items: 40,
    minutes: 18,
    description: 'The fullest profile, including fatigue and speed curves.',
  },
] as const;

export type TestModeId = (typeof TEST_MODES)[number]['id'];

export const TIERS = [
  { id: 'bronze', label: 'Bronze', minIq: 55, maxIq: 89 },
  { id: 'silver', label: 'Silver', minIq: 90, maxIq: 104 },
  { id: 'gold', label: 'Gold', minIq: 105, maxIq: 119 },
  { id: 'platinum', label: 'Platinum', minIq: 120, maxIq: 129 },
  { id: 'diamond', label: 'Diamond', minIq: 130, maxIq: 144 },
  { id: 'grandmaster', label: 'Grandmaster', minIq: 145, maxIq: 160 },
] as const;

export type TierId = (typeof TIERS)[number]['id'];

export const AVATAR_IDS = [
  'nova',
  'orbit',
  'bloom',
  'spark',
  'ripple',
  'comet',
  'pebble',
  'leaf',
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export const AVATARS = [
  { id: 'nova', label: 'Nova', accent: 'violet' },
  { id: 'orbit', label: 'Orbit', accent: 'cyan' },
  { id: 'bloom', label: 'Bloom', accent: 'lime' },
  { id: 'spark', label: 'Spark', accent: 'amber' },
  { id: 'ripple', label: 'Ripple', accent: 'coral' },
  { id: 'comet', label: 'Comet', accent: 'violet' },
  { id: 'pebble', label: 'Pebble', accent: 'cyan' },
  { id: 'leaf', label: 'Leaf', accent: 'lime' },
] as const satisfies readonly { id: AvatarId; label: string; accent: string }[];
