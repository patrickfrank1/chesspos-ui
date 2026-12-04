import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

When('I import the text {string}', async ({ page }, text: string) => {
	await page.getByTestId('tab-import').click();
	await page.getByTestId('import-input').fill(text);
	await page.getByTestId('import-button').click();
});

Then('I see the import error {string}', async ({ page }, message: string) => {
	await expect(page.getByTestId('import-error')).toHaveText(message);
});

Then('the move history is empty', async ({ page }) => {
	await expect(page.getByTestId('move-history')).toContainText('No moves yet.');
});
