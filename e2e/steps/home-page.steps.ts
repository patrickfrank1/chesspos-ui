import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

const boardWidthBefore = new WeakMap<Page, number>();

Given('the home page is open', async ({ page }) => {
	await page.goto('/');
});

When('the layout has rendered', async ({ page }) => {
	await expect(page.locator('.cm-chessboard')).toBeVisible();
	await expect(page.getByTestId('left-pane')).toBeVisible();
	await expect(page.getByTestId('right-pane')).toBeVisible();
});

Then('the board is in the left half', async ({ page }) => {
	const viewport = page.viewportSize();
	expect(viewport).not.toBeNull();
	const board = await page.locator('.cm-chessboard').boundingBox();
	expect(board).not.toBeNull();
	if (!viewport || !board) return;

	const middle = viewport.width / 2;
	expect(board.x).toBeGreaterThanOrEqual(0);
	expect(board.x + board.width).toBeLessThanOrEqual(middle);
});

Then('the right half is empty', async ({ page }) => {
	const rightPane = page.getByTestId('right-pane');
	await expect(rightPane).toBeVisible();
	await expect(rightPane).toHaveText('');
	await expect(rightPane.locator('*')).toHaveCount(0);
});

When('I drag the divider to the right', async ({ page }) => {
	const board = await page.locator('.cm-chessboard').boundingBox();
	expect(board).not.toBeNull();
	if (!board) return;
	boardWidthBefore.set(page, board.width);

	const divider = page.locator('[data-pane-resizer]');
	await expect(divider).toBeVisible();
	const box = await divider.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;

	const startX = box.x + box.width / 2;
	const startY = box.y + box.height / 2;
	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + 200, startY, { steps: 10 });
	await page.mouse.up();
});

Then('the board is wider than before', async ({ page }) => {
	const before = boardWidthBefore.get(page);
	expect(before).toBeDefined();
	if (before === undefined) return;

	await expect
		.poll(async () => {
			const board = await page.locator('.cm-chessboard').boundingBox();
			return board?.width ?? 0;
		})
		.toBeGreaterThan(before);
});
