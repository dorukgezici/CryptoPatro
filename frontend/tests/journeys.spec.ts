import { test, expect } from '@playwright/test';

test('a first visit becomes a private holding, with a separate demo and no required buy price', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.hero').getByRole('link', { name: 'Start tracking' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('How much do you own?').fill('0.735');
  await dialog.getByRole('button', { name: 'Add to my portfolio' }).click();
  await expect(page.getByRole('button', { name: 'Add missing buy prices' })).toBeVisible();
  await expect(page.locator('.holdings-panel')).toContainText('0.735 BTC');
  await page.getByRole('link', { name: 'CryptoPatro home' }).click();
  await expect(page.locator('.hero').getByRole('link', { name: 'My portfolio' })).toBeVisible();
  await page.locator('.hero').getByRole('link', { name: 'View demo' }).click();
  await expect(page.getByRole('button', { name: 'Demo portfolio' })).toBeVisible();
  await expect(page.locator('.holdings-panel')).not.toContainText('0.735 BTC');
  await page.getByRole('button', { name: 'View Bitcoin market' }).click();
  await expect(page.locator('.asset-card')).toHaveCount(1);
  await expect(page.locator('.asset-card')).toContainText('Bitcoin');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Demo portfolio' })).toBeVisible();
  await page.getByRole('button', { name: 'My portfolio', exact: true }).click();
  await expect(page.locator('.holdings-panel')).toContainText('0.735 BTC');
  await page.getByRole('button', { name: 'Markets', exact: true }).click();
  await page.getByRole('button', { name: 'Edit holding' }).click();
  await expect(dialog.getByLabel('How much do you own?')).toHaveValue('0.735');
});

test('market shortcuts, search, price alert setup and history work on a small phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  const toggle = page.getByRole('button', { name: 'Toggle navigation' });
  await toggle.click();
  await expect(page.getByRole('link', { name: 'Features' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await page.getByRole('link', { name: /^Ethereum\b/ }).click();
  await expect(page.locator('.asset-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Set ETH alert' }).click();
  await expect(page.getByLabel('Watch this asset')).toHaveValue('ethereum');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.asset-card')).toHaveCount(6);
  await page.getByLabel('Search markets').fill('nothing');
  await expect(page.getByRole('heading', { name: 'No matching assets' })).toBeVisible();
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: '24H', exact: true }).click();
  await expect(page.getByRole('button', { name: '24H', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Markets', exact: true })).toBeVisible();
  await expect(page.locator('.asset-card')).toHaveCount(6);
});

test('homepage remains useful without JavaScript and links to the guide', async ({ browser }) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 375, height: 812 },
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByText('What does CryptoPatro cost?')).toBeVisible();
  await page.locator('.site-footer').getByRole('link', { name: 'How it works' }).click();
  await expect(page.getByRole('heading', { name: 'Behind the numbers' })).toBeVisible();
  await page.goto('/app');
  await expect(page.getByText('Enable JavaScript', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add holding' })).not.toBeVisible();
  await page.close();
});
