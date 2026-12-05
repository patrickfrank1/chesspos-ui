import { expect, type Locator, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

interface MoveInfo {
	from: string;
	to: string;
	san: string;
}

const expectedMove = new WeakMap<Page, MoveInfo>();

function analysisLine(page: Page) {
	return page.getByTestId('analysis-line').first();
}

function pvMove(page: Page, index: number) {
	return analysisLine(page).getByTestId('pv-move').nth(index);
}

async function readMove(button: Locator): Promise<MoveInfo> {
	const from = await button.getAttribute('data-from');
	const to = await button.getAttribute('data-to');
	const san = (await button.textContent())?.trim() ?? '';

	if (!from || !to) throw new Error('The principal variation move has no squares.');
	return { from, to, san };
}

async function expectBoardMove(page: Page, move: MoveInfo) {
	for (const square of [move.from, move.to]) {
		await expect(
			page.locator(`.cm-chessboard g[data-square="${square}"] .marker-square`)
		).toHaveCount(1);
	}

	await expect(page.locator(`.cm-chessboard .pieces g[data-square="${move.from}"]`)).toHaveCount(0);
	await expect(page.locator(`.cm-chessboard .pieces g[data-square="${move.to}"]`)).toHaveCount(1);
}

When('the analysis has finished', async ({ page }) => {
	await expect(page.getByTestId('engine-status')).toHaveText(/ready/i, { timeout: 30000 });
});

When('I click the first move in the analysis', async ({ page }) => {
	const move = pvMove(page, 0);
	await expect(move).toBeVisible({ timeout: 30000 });

	expectedMove.set(page, await readMove(move));
	await move.click();
	await expect(move).toHaveAttribute('aria-current', 'true');
});

Then('the board shows the principal variation move', async ({ page }) => {
	const move = expectedMove.get(page);
	expect(move).toBeDefined();
	if (!move) return;

	await expectBoardMove(page, move);
});

Then('the board shows the second principal variation move', async ({ page }) => {
	const move = await readMove(pvMove(page, 1));
	await expectBoardMove(page, move);
});

When('I leave the analysis preview', async ({ page }) => {
	await page.getByTestId('preview-exit').click();
});

Then('no analysis move is current', async ({ page }) => {
	await expect(page.locator('[data-testid="pv-move"][aria-current="true"]')).toHaveCount(0);
});

When('the analysis panel is narrow', async ({ page }) => {
	await page.setViewportSize({ width: 600, height: 700 });
	await page.waitForTimeout(250);
});

Then('the first three lines of the variation are fully visible', async ({ page }) => {
	const moves = page.getByTestId('analysis-line').first().getByTestId('analysis-moves');
	const box = await moves.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;

	const rows = await moves.getByTestId('pv-move').evaluateAll((elements) => {
		const bottoms = new Map<number, number>();

		for (const element of elements) {
			const rect = element.getBoundingClientRect();
			const y = Math.round(rect.y);
			bottoms.set(y, Math.max(bottoms.get(y) ?? 0, rect.bottom));
		}

		return [...bottoms.entries()].sort(([first], [second]) => first - second);
	});

	expect(rows.length).toBeGreaterThanOrEqual(3);
	expect(rows[2][1]).toBeLessThanOrEqual(box.y + box.height + 1);
});

When('I copy the first analysis line', async ({ page }) => {
	const move = pvMove(page, 0);
	await expect(move).toBeVisible({ timeout: 30000 });

	expectedMove.set(page, await readMove(move));
	await analysisLine(page).getByTestId('pv-copy').click();
});

Then('the move list contains the first principal variation move', async ({ page }) => {
	const move = expectedMove.get(page);
	expect(move).toBeDefined();
	if (!move) return;

	await expect(
		page.getByTestId('move-history').getByRole('button', { name: move.san, exact: true })
	).toBeVisible();
});
