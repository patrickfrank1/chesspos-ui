import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

const wasmRequests = new WeakMap<Page, number>();

When('I open the analysis settings', async ({ page }) => {
	await page.getByTestId('analysis-settings').click();
});

When('I choose the full build', async ({ page }) => {
	await page.getByTestId('setting-build').click();
	await page.getByTestId('build-full').click();
});

Then('the build description shows {string}', async ({ page }, size: string) => {
	await expect(page.getByTestId('setting-build-description')).toContainText(size);
});

When('I turn on the advanced stats', async ({ page }) => {
	await page.getByTestId('setting-advanced').click();
});

Then('I see the advanced statistics', async ({ page }) => {
	const stats = page.getByTestId('advanced-stats');
	await expect(stats).toBeVisible({ timeout: 30000 });
	await expect(stats).toContainText('Nodes');
	await expect(stats).toContainText('TB hits');
	await expect(stats).toContainText('W/D/L');
});

When('I set the number of lines to {int}', async ({ page }, lines: number) => {
	await page.getByTestId('setting-lines').click();
	await page.getByTestId(`lines-${lines}`).click();
});

When('I choose unlimited depth', async ({ page }) => {
	await page.getByTestId('setting-infinite').click();
});

When('I apply the settings', async ({ page }) => {
	await page.getByTestId('settings-apply').click();
	await expect(page.getByTestId('settings-apply')).not.toBeVisible();
});

When('I close the analysis settings', async ({ page }) => {
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('settings-apply')).not.toBeVisible();
});

When('I change the thread count to {int}', async ({ page }, threads: number) => {
	wasmRequests.set(page, 0);
	page.on('request', (request) => {
		if (request.url().includes('.wasm')) {
			wasmRequests.set(page, (wasmRequests.get(page) ?? 0) + 1);
		}
	});

	const input = page.getByTestId('setting-threads');
	await input.fill(String(threads));
	await input.blur();
	await expect(input).toHaveValue(String(threads));
});

When('I turn on the raw view', async ({ page }) => {
	await page.getByTestId('setting-raw').click();
});

When('I reload the page', async ({ page }) => {
	await page.reload();
	await page.locator('.cm-chessboard').waitFor({ timeout: 30000 });
});

Then('the analysis still shows {int} principal variation', async ({ page }, count: number) => {
	await expect
		.poll(async () => page.getByTestId('analysis-line').count(), { timeout: 5000 })
		.toBe(count);
});

Then('the analysis shows {int} principal variations', async ({ page }, count: number) => {
	await expect
		.poll(async () => page.getByTestId('analysis-line').count(), { timeout: 30000 })
		.toBe(count);
});

Then('the engine is not downloaded again', async ({ page }) => {
	await page.waitForTimeout(1200);
	expect(wasmRequests.get(page) ?? 0).toBe(0);
});

Then('the thread input allows {int} threads', async ({ page }, count: number) => {
	await expect(page.getByTestId('setting-threads')).toHaveAttribute('max', String(count));
});

Then('the thread input shows {int}', async ({ page }, count: number) => {
	await expect(page.getByTestId('setting-threads')).toHaveValue(String(count));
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
