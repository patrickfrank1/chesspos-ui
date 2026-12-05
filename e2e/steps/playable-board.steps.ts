import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { clickSquare, dragPiece, expectPiece } from '../support/chessboard';

const { Given, When, Then } = createBdd();

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

async function openHome(page: Page, url = `/?fen=${encodeURIComponent(START_FEN)}`) {
	await page.goto(url);
	await expect(page.locator('.cm-chessboard')).toBeVisible({ timeout: 30000 });
}

Given('the home page is open in play mode', async ({ page }) => {
	await openHome(page);
});

Given('the home page is open with the FEN {string}', async ({ page }, fen: string) => {
	await openHome(page, `/?fen=${encodeURIComponent(fen)}`);
});

When('I move the piece from {word} to {word}', async ({ page }, from: string, to: string) => {
	await dragPiece(page, from, to);
});

When('I click the piece on {word}', async ({ page }, square: string) => {
	await clickSquare(page, square);
});

When('I click the square {word}', async ({ page }, square: string) => {
	await clickSquare(page, square);
});

Then(
	'the board shows a {word} {word} on {word}',
	async ({ page }, color: string, piece: string, square: string) => {
		await expectPiece(page, color, piece, square);
	}
);

Then(
	'the board still shows a {word} {word} on {word}',
	async ({ page }, color: string, piece: string, square: string) => {
		await expectPiece(page, color, piece, square);
	}
);

Then(
	'the squares {word} and {word} are marked as legal moves',
	async ({ page }, first: string, second: string) => {
		for (const square of [first, second]) {
			await expect(
				page.locator(`.cm-chessboard g[data-square="${square}"] .marker-dot`)
			).toHaveCount(1);
		}
	}
);

Then(
	'the squares {word} and {word} are marked as the last move',
	async ({ page }, first: string, second: string) => {
		for (const square of [first, second]) {
			await expect(
				page.locator(`.cm-chessboard g[data-square="${square}"] .marker-square`)
			).toHaveCount(1);
		}
	}
);

When('I choose the queen', async ({ page }) => {
	const dialog = page.locator('.promotion-dialog-group');
	await expect(dialog).toBeVisible();

	const queen = dialog.locator('g.promotion-dialog-button-group[data-piece="wq"]');
	await expect(queen).toBeVisible();
	await queen.click();
});

Then('the status is {string}', async ({ page }, status: string) => {
	await expect(page.getByTestId('game-status')).toHaveText(status);
});
