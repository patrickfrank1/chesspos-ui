import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, Then } = createBdd();

Given('the default game is open', async ({ page }) => {
	await page.goto('/');
});

Then('the current move in the move list is {string}', async ({ page }, san: string) => {
	const current = page.getByTestId('move-list').getByRole('button', { name: san, exact: true });
	await expect(current).toHaveAttribute('aria-current', 'true');
	await expect(current).toBeInViewport();
});

Then('the move list has {int} plies', async ({ page }, count: number) => {
	await expect(page.getByTestId('move-list').getByRole('button')).toHaveCount(count);
});
