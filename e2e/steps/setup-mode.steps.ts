import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { squarePoint } from '../support/chessboard';

const { Given, When, Then } = createBdd();

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

async function openSetup(page: Page, empty: boolean) {
	await page.setViewportSize({ width: 1280, height: 1100 });
	await page.goto(`/?fen=${encodeURIComponent(START_FEN)}`);
	await expect(page.locator('.cm-chessboard')).toBeVisible({ timeout: 30000 });

	await page.getByTestId('mode-setup').click();
	await expect(page.getByTestId('setup-palette')).toBeVisible();

	if (empty) {
		await page.getByTestId('setup-clear').click();
	} else {
		await page.getByTestId('setup-start-position').click();
	}
}

Given('setup mode is open on an empty board', async ({ page }) => {
	await openSetup(page, true);
});

Given('setup mode is open at the starting position', async ({ page }) => {
	await openSetup(page, false);
});

When('I drag a black knight onto d5', async ({ page }) => {
	await page.getByTestId('setup-palette').scrollIntoViewIfNeeded();

	const source = page.getByTestId('palette-bn');
	const sourceBox = await source.boundingBox();
	const target = await squarePoint(page, 'd5');
	expect(sourceBox).not.toBeNull();
	if (!sourceBox) return;

	await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
	await page.mouse.down();
	await page.mouse.move(target.x, target.y, { steps: 12 });
	await page.mouse.up();
});

When('I drag the piece from a1 off the board', async ({ page }) => {
	await page.locator('.cm-chessboard').scrollIntoViewIfNeeded();

	const start = await squarePoint(page, 'a1');
	const board = await page.locator('.cm-chessboard').boundingBox();
	expect(board).not.toBeNull();
	if (!board) return;

	const end = { x: board.x + board.width + 80, y: board.y + board.height / 2 };
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(end.x, end.y, { steps: 12 });
	await page.mouse.up();
});

When('I set the side to move to black', async ({ page }) => {
	await page.getByTestId('setup-turn-black').click();
});

When('I start playing', async ({ page }) => {
	await page.getByTestId('setup-start').click();
});

Then('I see the setup error {string}', async ({ page }, message: string) => {
	await expect(page.getByTestId('setup-error')).toHaveText(message);
});

When('I clear the board', async ({ page }) => {
	await page.getByTestId('setup-clear').click();
});

When('I restore the starting position', async ({ page }) => {
	await page.getByTestId('setup-start-position').click();
});

Then('the board is empty', async ({ page }) => {
	await expect(page.locator('.cm-chessboard g[data-piece]')).toHaveCount(0);
});

Then('the board shows {int} pieces', async ({ page }, count: number) => {
	await expect(page.locator('.cm-chessboard g[data-piece]')).toHaveCount(count);
});
