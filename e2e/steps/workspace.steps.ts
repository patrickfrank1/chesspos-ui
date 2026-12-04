import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

When('the workspace has rendered', async ({ page }) => {
	await expect(page.locator('.cm-chessboard')).toBeVisible();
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
