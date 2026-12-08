import { expect, test } from '@playwright/test';

import { answerFirstItem, expectNoHorizontalOverflow } from './helpers';

test('landing, onboarding, and one answered item', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /think in pictures not paragraphs/i }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/onboarding');
  await expect(page.getByRole('heading', { name: 'Pick a shape. Pick a stage.' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'How deep do you want to go?' })).toBeVisible();
  await page.getByRole('button', { name: /Quick Spark/ }).click();
  await page.getByRole('button', { name: 'Start assessment' }).click();

  await expect(page).toHaveURL(/\/play\/[0-9a-z-]+$/i);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await answerFirstItem(page);
  await expect(page.getByText('2 of 12', { exact: true })).toBeVisible({ timeout: 30_000 });
});

test('public leaderboard renders the demo cohort', async ({ page }) => {
  await page.goto('/leaderboard');
  await expect(page.getByRole('heading', { name: 'The leaderboard' })).toBeVisible();
  await expect(page.getByText('Demo norms', { exact: true }).first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
