import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

Then('the right half shows the Analysis tab', async ({ page }) => {
	const tab = page.getByTestId('tab-analysis');
	await expect(tab).toBeVisible();
	await expect(tab).toHaveAttribute('aria-selected', 'true');
});

Then('the right half offers the {word} tab', async ({ page }, name: string) => {
	await expect(page.getByTestId(`tab-${name.toLowerCase()}`)).toBeVisible();
});

When('I open the {word} tab', async ({ page }, name: string) => {
	await page.getByTestId(`tab-${name.toLowerCase()}`).click();
});

Then('the right half shows {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('right-pane').getByRole('tabpanel').getByText(text)).toBeVisible();
});
