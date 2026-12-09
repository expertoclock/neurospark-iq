import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { completeQuickAttempt, expectNoHorizontalOverflow } from './helpers';

function violationSummary(
  violations: readonly {
    id: string;
    impact?: string | null;
    help: string;
    nodes: readonly { target: readonly unknown[] }[];
  }[],
): string {
  return violations
    .map(
      (violation) =>
        `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}\n${violation.nodes
          .map((node) => `  ${node.target.join(' ')}`)
          .join('\n')}`,
    )
    .join('\n\n');
}

test('onboarding has no serious or critical axe findings', async ({ page }) => {
  await page.goto('/onboarding');
  await expect(page.getByRole('heading', { name: 'Pick a shape. Pick a stage.' })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );

  expect(serious, violationSummary(serious)).toEqual([]);
});

test('completed result has no serious or critical axe findings', async ({ context, page }) => {
  const { attemptId } = await completeQuickAttempt(context);

  await page.goto(`/results/${attemptId}`);
  await expect(page.getByText('Full-scale estimate', { exact: true })).toBeVisible();
  await expect(page.getByText(/95% interval:/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Deeper look' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'IQ estimate distribution' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Five-domain percentile profile' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );

  expect(serious, violationSummary(serious)).toEqual([]);
});
