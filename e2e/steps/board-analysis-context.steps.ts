import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { When, Then } = createBdd();

Then('the analysis shows a line for White to move', async ({ page }) => {
	await expect(page.getByTestId('analysis-moves').first()).toHaveText(/^1\. /, {
		timeout: 30000
	});
});

Then('the analysis panel is fenced during setup', async ({ page }) => {
	await expect(page.getByTestId('analysis-panel')).not.toBeVisible();
	await expect(page.getByTestId('analysis-setup-message')).toBeVisible();
});

Then('the chat input is disabled', async ({ page }) => {
	await expect(page.getByTestId('explanation-input')).toBeDisabled();
});

Then('the setup chat notice is visible', async ({ page }) => {
	await expect(page.getByTestId('explanation-setup-message')).toBeVisible();
});

When('I switch back to play mode', async ({ page }) => {
	await page.getByTestId('mode-play').click();
});

Then('the analysis source is {string}', async ({ page }, source: string) => {
	await expect(page.getByTestId('analysis-source')).toHaveText(source);
});
