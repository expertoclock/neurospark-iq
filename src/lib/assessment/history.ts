import { count, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';

import type { AppDatabase } from '@/lib/db/factory';
import { attemptItems, attempts } from '@/lib/db/schema';
import { MODE_PLANS } from '@/lib/psychometrics/cat';
import { VALIDITY_FLAGS } from '@/lib/psychometrics/validity';

import type { AttemptHistoryItemDto } from './dto';

type ReadExecutor = Pick<AppDatabase, 'select'>;

const ValidityFlagsSchema = z.array(z.enum(VALIDITY_FLAGS));

export async function listAttemptHistory(
  db: ReadExecutor,
  profileId: string,
  limit = 50,
): Promise<AttemptHistoryItemDto[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('History limit must be an integer between 1 and 100.');
  }

  const rows = await db
    .select()
    .from(attempts)
    .where(eq(attempts.profileId, profileId))
    .orderBy(desc(attempts.startedAt))
    .limit(limit);
  const ids = rows.map((row) => row.id);
  const counts =
    ids.length > 0
      ? await db
          .select({
            attemptId: attemptItems.attemptId,
            served: count(),
            answered: sql<number>`sum(case when ${attemptItems.answeredAt} is not null then 1 else 0 end)`,
          })
          .from(attemptItems)
          .where(inArray(attemptItems.attemptId, ids))
          .groupBy(attemptItems.attemptId)
      : [];
  const countsByAttempt = new Map(counts.map((row) => [row.attemptId, row]));

  return rows.map((row) => {
    const itemCounts = countsByAttempt.get(row.id);
    const parsedFlags = ValidityFlagsSchema.safeParse(row.validityFlags);

    return {
      id: row.id,
      mode: row.mode,
      status: row.status,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      durationMs: row.durationMs,
      iq: row.iq,
      percentile: row.percentile,
      ciLow: row.ciLow,
      ciHigh: row.ciHigh,
      tier: row.tier,
      validity: row.validity,
      validityFlags: parsedFlags.success ? parsedFlags.data : [],
      theta: row.theta,
      se: row.se,
      answeredItems: Number(itemCounts?.answered ?? 0),
      totalItems: MODE_PLANS[row.mode].totalItems,
    };
  });
}
