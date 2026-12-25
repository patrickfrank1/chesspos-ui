import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const downloads = new WeakMap<Page, { count: number }>();

Given('the home page is open with tracked engine downloads', async ({ page }) => {
	const state = { count: 0 };
	downloads.set(page, state);

	await page.route(/\/stockfish-[^/?#]+\.wasm$/, async (route) => {
		state.count += 1;
		await route.continue();
	});

	await page.goto(`/?fen=${encodeURIComponent(START_FEN)}`);
});

When('I reload the engine page', async ({ page }) => {
	await page.reload();
});

Then('the page reports cross-origin isolation', async ({ page }) => {
	expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
});

Then('the engine is {string}', async ({ page }, name: string) => {
	await expect(page.getByTestId('engine-status')).toContainText(name);
});

Then('the engine was downloaded once', ({ page }) => {
	expect(downloads.get(page)?.count).toBe(1);
});
