import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

Given('the board preview page is open', async ({ page }) => {
	await page.goto('/board');
});

When('the board has rendered', async ({ page }) => {
	await expect(page.locator('.cm-chessboard')).toBeVisible({ timeout: 30000 });
});

Then('it shows {int} pieces', async ({ page }, count: number) => {
	await expect(page.locator('.cm-chessboard g[data-piece]')).toHaveCount(count);
});
