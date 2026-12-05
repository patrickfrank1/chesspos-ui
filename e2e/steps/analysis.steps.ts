import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

function firstMoves(page: import('@playwright/test').Page) {
	return page.getByTestId('analysis-moves').first();
}

Then('the analysis shows a principal variation', async ({ page }) => {
	const moves = firstMoves(page);
	await expect(moves).toBeVisible({ timeout: 30000 });
	await expect(moves).not.toHaveText('');
});

Then('the analysis shows a depth', async ({ page }) => {
	await expect(page.getByTestId('analysis-depth')).toHaveText(/\d+/, { timeout: 30000 });
});

Then('the analysis shows a score', async ({ page }) => {
	await expect(page.getByTestId('analysis-score')).toHaveText(/^([+-]\d+\.\d{2}|[+-]?M\d+)$/, {
		timeout: 30000
	});
});

Then('the analysis shows a line for Black to move', async ({ page }) => {
	await expect(firstMoves(page)).toHaveText(/^1\.\.\./, { timeout: 30000 });
});

When('I pause the analysis', async ({ page }) => {
	await page.getByTestId('analysis-pause').click();
});

When('I resume the analysis', async ({ page }) => {
	await page.getByTestId('analysis-pause').click();
});

Then('the analysis is paused', async ({ page }) => {
	await expect(page.getByTestId('engine-status')).toHaveText(/paused/i);
});

Then('the analysis is searching', async ({ page }) => {
	await expect(page.getByTestId('engine-status')).toHaveText(/searching/i);
});

Then('the board has an evaluation bar', async ({ page }) => {
	const bar = page.getByTestId('eval-bar');
	await expect(bar).toBeVisible();
	await expect(bar.getByTestId('eval-fill')).toHaveAttribute('style', /height: \d+(\.\d+)?%/);

	const board = await page.locator('.cm-chessboard').boundingBox();
	const box = await bar.boundingBox();
	expect(board).not.toBeNull();
	expect(box).not.toBeNull();
	if (!board || !box) return;

	expect(box.x).toBeGreaterThanOrEqual(board.x + board.width);
});

Then('the analysis shows {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('analysis-panel').getByText(text)).toBeVisible({ timeout: 30000 });
});
