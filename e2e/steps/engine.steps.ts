import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Then } = createBdd();

Then('the page reports cross-origin isolation', async ({ page }) => {
	expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
});

Then('the engine reports that it is ready', async ({ page }) => {
	await expect(page.getByTestId('engine-status')).toHaveText(/ready/i, { timeout: 30000 });
});

Then('the engine is {string}', async ({ page }, name: string) => {
	await expect(page.getByTestId('engine-status')).toContainText(name);
});
