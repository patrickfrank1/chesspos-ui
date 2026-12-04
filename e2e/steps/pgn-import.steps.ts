import { createBdd } from 'playwright-bdd';

const { When } = createBdd();

When('I import the PGN:', async ({ page }, pgn: string) => {
	await page.getByTestId('tab-import').click();
	await page.getByTestId('import-input').fill(pgn);
	await page.getByTestId('import-button').click();
});
