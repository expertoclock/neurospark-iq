import { createClient } from '@libsql/client';
import { expect, type APIResponse, type BrowserContext, type Page } from '@playwright/test';

const ORIGIN = 'http://localhost:3100';
let profileCount = 0;

type AttemptBody = {
  attempt: { id: string };
  item: { id: string } | null;
};

async function expectOk(response: APIResponse, label: string): Promise<void> {
  if (!response.ok()) {
    throw new Error(`${label}: ${response.status()} ${await response.text()}`);
  }
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );

  expect(overflow).toBe(0);
}

export async function completeQuickAttempt(
  context: BrowserContext,
): Promise<{ attemptId: string; profileId: string }> {
  const request = context.request;
  profileCount += 1;

  const profileResponse = await request.post(`${ORIGIN}/api/profiles`, {
    headers: { origin: ORIGIN },
    data: {
      nickname: `E2E ${profileCount}`,
      avatar: 'nova',
      ageGroup: 'adults',
      leaderboardOptIn: false,
    },
  });
  await expectOk(profileResponse, 'Create profile');
  const { profile } = (await profileResponse.json()) as { profile: { id: string } };

  const attemptResponse = await request.post(`${ORIGIN}/api/attempts`, {
    headers: { origin: ORIGIN },
    data: { mode: 'quick', calmMode: false },
  });
  await expectOk(attemptResponse, 'Create attempt');
  const initial = (await attemptResponse.json()) as AttemptBody;
  const attemptId = initial.attempt.id;
  let item = initial.item;
  const client = createClient({ url: 'file:./data/e2e.db' });

  try {
    for (let step = 0; step < 20 && item; step += 1) {
      const rows = await client.execute({
        sql: 'select answer_key from attempt_items where id = ?',
        args: [item.id],
      });
      const row = rows.rows[0];

      if (!row) {
        throw new Error(`No stored answer key for ${item.id}`);
      }

      const answerKey = JSON.parse(String(row.answer_key));
      const answerResponse = await request.post(`${ORIGIN}/api/attempts/${attemptId}/answers`, {
        headers: { origin: ORIGIN },
        data: { itemId: item.id, response: answerKey },
      });
      await expectOk(answerResponse, 'Submit answer');
      const answered = (await answerResponse.json()) as AttemptBody;
      item = answered.item;
    }
  } finally {
    await client.close();
  }

  expect(item).toBeNull();

  return { attemptId, profileId: profile.id };
}

export async function answerFirstItem(page: Page): Promise<void> {
  const option = page.getByRole('button', { name: /^Option 1\./ }).first();

  if (await option.isVisible().catch(() => false)) {
    await option.click();
    return;
  }

  const watch = page.getByRole('button', { name: 'Watch sequence' });

  if (await watch.isVisible().catch(() => false)) {
    await watch.click();
    await expect(page.getByText('Your turn')).toBeVisible({ timeout: 30_000 });
    const prompt = await page.getByText(/Tap \d+ tiles in order/).innerText();
    const count = Number(prompt.match(/Tap (\d+)/)?.[1] ?? 1);
    const tiles = page.getByRole('button', { name: /^Row \d+, column \d+/ });

    for (let index = 0; index < count; index += 1) {
      await tiles.nth(index).click();
    }

    await page.getByRole('button', { name: 'Submit recall' }).click();
    return;
  }

  const startTrials = page.getByRole('button', { name: 'Start trials' });

  if (await startTrials.isVisible().catch(() => false)) {
    await startTrials.click();

    for (let index = 0; index < 30; index += 1) {
      const noMatch = page.getByRole('button', { name: 'No match' });

      if (!(await noMatch.isVisible().catch(() => false))) {
        break;
      }

      await noMatch.click({ timeout: 2_000 }).catch(() => undefined);
      await page.waitForTimeout(200);
    }

    return;
  }

  throw new Error('No answer control found on the play screen.');
}
