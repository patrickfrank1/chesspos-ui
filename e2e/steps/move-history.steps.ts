import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { expectNoPiece } from '../support/chessboard';

const { When, Then } = createBdd();

Then(
	'the move history shows {string} and {string}',
	async ({ page }, first: string, second: string) => {
		const history = page.getByTestId('move-history');
		await expect(history.getByRole('button', { name: first, exact: true })).toBeVisible();
		await expect(history.getByRole('button', { name: second, exact: true })).toBeVisible();
	}
);

When('I click the move {string} in the history', async ({ page }, san: string) => {
	await page.getByTestId('move-history').getByRole('button', { name: san, exact: true }).click();
});

Then('the move {string} is the current move', async ({ page }, san: string) => {
	await expect(
		page.getByTestId('move-history').getByRole('button', { name: san, exact: true })
	).toHaveAttribute('aria-current', 'true');
});

Then('the move list shows {string}', async ({ page }, expected: string) => {
	await expect(page.getByTestId('move-list')).toHaveText(expected);
});

Then(
	'the moves {string} and {string} are on the same line',
	async ({ page }, first: string, second: string) => {
		const history = page.getByTestId('move-history');
		const a = await history.getByRole('button', { name: first, exact: true }).boundingBox();
		const b = await history.getByRole('button', { name: second, exact: true }).boundingBox();

		expect(a).not.toBeNull();
		expect(b).not.toBeNull();
		if (!a || !b) return;

		expect(Math.abs(a.y - b.y)).toBeLessThan(2);
		expect(b.x).toBeGreaterThan(a.x);
	}
);

When('I click the {string} button', async ({ page }, name: string) => {
	await page.getByTestId('move-history').getByRole('button', { name, exact: true }).click();
});

When('I press the left arrow key', async ({ page }) => {
	await page.keyboard.press('ArrowLeft');
});

When('I press the right arrow key', async ({ page }) => {
	await page.keyboard.press('ArrowRight');
});

Then(
	'the board does not show a {word} {word} on {word}',
	async ({ page }, color: string, piece: string, square: string) => {
		await expectNoPiece(page, color, piece, square);
	}
);
