import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

Given('a visitor opens the landing page', async ({ page }) => {
	await page.goto('/');
});

When('the page has loaded', async ({ page }) => {
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

Then('they see the heading {string}', async ({ page }, heading: string) => {
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
});
