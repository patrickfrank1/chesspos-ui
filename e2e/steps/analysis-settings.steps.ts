import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

When('I choose the {word} engine', async ({ page }, engine: string) => {
	await page.getByTestId('engine-select').click();
	await page.getByTestId(`engine-option-${engine}`).click();
});

When('I open the analysis settings', async ({ page }) => {
	await page.getByTestId('analysis-settings').click();
});

When('I set the number of lines to {int}', async ({ page }, lines: number) => {
	await page.getByTestId('setting-lines').click();
	await page.getByTestId(`lines-${lines}`).click();
});

When('I choose unlimited depth', async ({ page }) => {
	await page.getByTestId('setting-depth').click();
	await page.getByTestId('depth-infinite').click();
});

When('I turn on the raw view', async ({ page }) => {
	await page.getByTestId('setting-raw').click();
});

When('I reload the page', async ({ page }) => {
	await page.reload();
	await page.locator('.cm-chessboard').waitFor();
});

Then('the analysis shows {int} principal variations', async ({ page }, count: number) => {
	await expect
		.poll(async () => page.getByTestId('analysis-line').count(), { timeout: 30000 })
		.toBe(count);
});

Then('the depth keeps increasing', async ({ page }) => {
	const depth = page.getByTestId('analysis-depth');
	await expect(depth).toBeVisible({ timeout: 30000 });

	const first = Number(await depth.textContent());

	await expect
		.poll(async () => Number(await depth.textContent()), { timeout: 45000 })
		.toBeGreaterThan(first);
});

Then('I see the UCI output', async ({ page }) => {
	const log = page.getByTestId('raw-log');
	await expect(log).toBeVisible({ timeout: 30000 });
	await expect(log).toContainText('info depth');
});
