import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

When('the workspace has rendered', async ({ page }) => {
	await expect(page.locator('.cm-chessboard')).toBeVisible({ timeout: 30000 });
	await expect(page.getByTestId('tab-moves')).toBeVisible();
	await expect(page.getByTestId('tab-import')).toBeVisible();
});

Then('the moves panel is visible', async ({ page }) => {
	await expect(page.getByTestId('move-history')).toBeVisible();
});

Then('the import panel is hidden', async ({ page }) => {
	await expect(page.getByTestId('import-widget')).not.toBeVisible();
});

When('I click the {string} tab', async ({ page }, name: string) => {
	await page.getByTestId(`tab-${name.toLowerCase()}`).click();
});

Then('the import panel is visible', async ({ page }) => {
	await expect(page.getByTestId('import-widget')).toBeVisible();
});

Then('the moves panel is hidden', async ({ page }) => {
	await expect(page.getByTestId('move-history')).not.toBeVisible();
});

Then('the board is still visible', async ({ page }) => {
	const board = page.locator('.cm-chessboard');
	await expect(board).toBeVisible();

	const box = await board.boundingBox();
	const viewport = page.viewportSize();
	expect(box).not.toBeNull();
	expect(viewport).not.toBeNull();
	if (!box || !viewport) return;

	expect(box.y).toBeGreaterThanOrEqual(0);
	expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
});

When('I switch to setup mode', async ({ page }) => {
	await page.getByTestId('mode-setup').click();
});

Then('the setup panel is visible', async ({ page }) => {
	await expect(page.getByTestId('setup-palette')).toBeVisible();
});

Then('the start playing button is visible on screen', async ({ page }) => {
	const button = page.getByTestId('setup-start');
	await expect(button).toBeVisible();

	const box = await button.boundingBox();
	const viewport = page.viewportSize();
	expect(box).not.toBeNull();
	expect(viewport).not.toBeNull();
	if (!box || !viewport) return;

	expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
});

Then('the white and black piece pickers share one row', async ({ page }) => {
	const white = await page.getByTestId('palette-wk').boundingBox();
	const black = await page.getByTestId('palette-bk').boundingBox();
	expect(white).not.toBeNull();
	expect(black).not.toBeNull();
	if (!white || !black) return;

	expect(Math.abs(white.y - black.y)).toBeLessThan(2);
});

Then('the move and castling controls share the next row', async ({ page }) => {
	const palette = await page.getByTestId('palette-wk').boundingBox();
	const turn = await page.getByTestId('setup-turn-white').boundingBox();
	const castling = await page.getByTestId('setup-castling-K').boundingBox();
	expect(palette).not.toBeNull();
	expect(turn).not.toBeNull();
	expect(castling).not.toBeNull();
	if (!palette || !turn || !castling) return;

	expect(Math.abs(turn.y - castling.y)).toBeLessThan(12);
	expect(turn.y).toBeGreaterThan(palette.y + palette.height);
});

Then(
	'the board takes at least {int} percent of the viewport height',
	async ({ page }, percent: number) => {
		const box = await page.locator('.cm-chessboard').boundingBox();
		const viewport = page.viewportSize();
		expect(box).not.toBeNull();
		expect(viewport).not.toBeNull();
		if (!box || !viewport) return;

		expect(box.height / viewport.height).toBeGreaterThanOrEqual(percent / 100);
	}
);
