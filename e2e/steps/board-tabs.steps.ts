import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

When('I add a new board', async ({ page }) => {
	await page.getByTestId('board-tab-add').click();
});

When('I add {int} new boards', async ({ page }, count: number) => {
	for (let index = 0; index < count; index += 1) {
		await page.getByTestId('board-tab-add').click();
	}
});

When('I switch to the board tab {string}', async ({ page }, title: string) => {
	await page.locator(`[data-testid="board-tab"][data-title="${title}"]`).getByRole('tab').click();
});

When('I close the board tab {string}', async ({ page }, title: string) => {
	await page
		.locator(`[data-testid="board-tab"][data-title="${title}"]`)
		.getByRole('button', { name: `Close ${title}` })
		.click();
});

When('I reopen the board {string} from recently closed', async ({ page }, title: string) => {
	await page.getByTestId('board-tab-recent').click();
	await page.getByTestId('closed-board').filter({ hasText: title }).getByRole('button').click();
});

Then('there are {int} board tabs', async ({ page }, count: number) => {
	await expect(page.getByTestId('board-tab')).toHaveCount(count);
});

Then('there is {int} board tab', async ({ page }, count: number) => {
	await expect(page.getByTestId('board-tab')).toHaveCount(count);
});

Then('the active board tab is {string}', async ({ page }, title: string) => {
	const tab = page.locator(`[data-testid="board-tab"][data-title="${title}"]`);
	await expect(tab).toHaveAttribute('data-active', 'true');
});

Then('the add board button is disabled', async ({ page }) => {
	await expect(page.getByTestId('board-tab-add')).toBeDisabled();
});

Then('the add board button is enabled', async ({ page }) => {
	await expect(page.getByTestId('board-tab-add')).toBeEnabled();
});
