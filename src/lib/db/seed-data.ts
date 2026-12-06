import { AVATARS, TIERS } from '@/lib/constants';

import { AGE_GROUPS, DOMAIN_CODES, TEST_MODES, type NewLeaderboardEntry } from './schema';

const NICKNAMES = [
  'Nova',
  'Orbit',
  'Bloom',
  'Spark',
  'Ripple',
  'Comet',
  'Pebble',
  'Leaf',
  'Drift',
  'Prism',
  'Echo',
  'Fable',
  'Glint',
  'Harbor',
  'Indigo',
  'Juniper',
  'Kite',
  'Lumen',
  'Meadow',
  'Nimbus',
  'Opal',
  'Pilot',
  'Quartz',
  'Reef',
  'Sable',
  'Tide',
  'Umber',
  'Vale',
  'Willow',
  'Zephyr',
] as const;

const BASE_TIME = Date.UTC(2026, 0, 1);
const DEFAULT_SEED = 0x9e3779b9;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normal(mean: number, sd: number, random: () => number): number {
  const u1 = Math.max(random(), Number.EPSILON);
  const u2 = random();
  return mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const density = 0.3989423 * Math.exp((-z * z) / 2);
  const probability =
    1 -
    density * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z >= 0 ? probability : 1 - probability;
}

function percentileFor(value: number): number {
  return Math.round(normalCdf((value - 100) / 15) * 1000) / 10;
}

function tierFor(iq: number): (typeof TIERS)[number]['id'] {
  return TIERS.find((tier) => iq >= tier.minIq && iq <= tier.maxIq)?.id ?? 'grandmaster';
}

function avatarFor(index: number): string {
  return AVATARS[index % AVATARS.length]?.id ?? 'nova';
}

function nicknameFor(index: number): string {
  return `${NICKNAMES[index % NICKNAMES.length] ?? 'Nova'} ${String(index + 1).padStart(2, '0')}`;
}

export type SyntheticLeaderboardOptions = {
  perStratum?: number;
  seed?: number;
};

export function createSyntheticLeaderboardEntries(
  options: SyntheticLeaderboardOptions = {},
): NewLeaderboardEntry[] {
  const perStratum = Math.max(1, Math.floor(options.perStratum ?? 50));
  const random = mulberry32(options.seed ?? DEFAULT_SEED);
  const rows: NewLeaderboardEntry[] = [];

  AGE_GROUPS.forEach((ageGroup, ageIndex) => {
    TEST_MODES.forEach((mode, modeIndex) => {
      for (let sample = 0; sample < perStratum; sample += 1) {
        const iq = clamp(Math.round(normal(100, 15, random)), 55, 160);
        const percentile = percentileFor(iq);
        const tier = tierFor(iq);
        const nickname = nicknameFor(sample + ageIndex * 7 + modeIndex * 3);
        const avatar = avatarFor(sample + ageIndex * 11 + modeIndex * 5);
        const createdAt =
          BASE_TIME + ageIndex * 7 * 86_400_000 + modeIndex * 86_400_000 + sample * 3_600_000;
        const idBase = `synthetic-${ageGroup}-${mode}-${String(sample).padStart(3, '0')}`;

        rows.push({
          id: `${idBase}-overall`,
          profileId: null,
          attemptId: null,
          nickname,
          avatar,
          ageGroup,
          mode,
          domain: 'overall',
          iq,
          percentile,
          tier,
          domainIndex: null,
          domainPercentile: null,
          isSynthetic: true,
          createdAt,
        });

        DOMAIN_CODES.forEach((domain, domainIndexOffset) => {
          const domainIndex = clamp(
            Math.round(100 + 0.65 * (iq - 100) + normal(0, 9, random)),
            55,
            160,
          );
          const domainPercentile = percentileFor(domainIndex);

          rows.push({
            id: `${idBase}-${domain}`,
            profileId: null,
            attemptId: null,
            nickname,
            avatar,
            ageGroup,
            mode,
            domain,
            iq,
            percentile,
            tier,
            domainIndex,
            domainPercentile,
            isSynthetic: true,
            createdAt: createdAt + domainIndexOffset + 1,
          });
        });
      }
    });
  });

  return rows;
}
