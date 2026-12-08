import { expect, test } from '@playwright/test';

import { startChoiceAttempt } from './helpers';

test('keyboard shortcuts help opens, traps focus, and returns focus', async ({ context, page }) => {
  const { attemptId } = await startChoiceAttempt(context);

  await page.goto(`/play/${attemptId}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const trigger = page.getByRole('button', { name: 'Keyboard shortcuts' });
  await expect(trigger).toBeVisible();
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Select a choice or speed option')).toBeVisible();
  await expect(dialog.getByText('Match / no match in N-back')).toBeVisible();

  const close = dialog.getByRole('button', { name: 'Close keyboard shortcuts' });
  await expect(close).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await page.keyboard.type('?');
  await expect(dialog).toBeVisible();

  await close.click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});
