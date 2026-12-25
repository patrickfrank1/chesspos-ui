import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

function sse(chunks: object[]): string {
	return [
		...chunks.flatMap((chunk) => [`data: ${JSON.stringify(chunk)}`, '']),
		'data: [DONE]',
		''
	].join('\n');
}

Given(
	'the chat API returns a settings request for {int} lines and then a reply',
	async ({ page }, lines: number) => {
		let requestCount = 0;
		await page.route('**/api/chat', async (route) => {
			requestCount += 1;
			if (requestCount === 1) {
				const body = sse([
					{ type: 'start' },
					{
						type: 'tool-input-start',
						toolCallId: 'settings-request-1',
						toolName: 'request_analysis_settings'
					},
					{
						type: 'tool-input-available',
						toolCallId: 'settings-request-1',
						toolName: 'request_analysis_settings',
						input: { reason: 'I need more candidate moves.', multipv: lines }
					},
					{ type: 'finish', finishReason: 'tool-calls' }
				]);
				await route.fulfill({ status: 200, contentType: 'text/event-stream', body });
				return;
			}

			const body = sse([
				{ type: 'start' },
				{ type: 'text-start', id: 'text-settings-request' },
				{
					type: 'text-delta',
					id: 'text-settings-request',
					delta: 'The settings request is above.'
				},
				{ type: 'text-end', id: 'text-settings-request' },
				{ type: 'finish' }
			]);
			await route.fulfill({ status: 200, contentType: 'text/event-stream', body });
		});
	}
);

Then('the settings request shows {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('settings-request')).toContainText(text);
});

When('I open the analysis settings from the request', async ({ page }) => {
	await page.getByTestId('settings-request-open').click();
});

Then('the analysis settings popover is visible', async ({ page }) => {
	await expect(page.getByTestId('setting-depth')).toBeVisible();
});

When('I dismiss the settings request', async ({ page }) => {
	await page.getByTestId('settings-request-dismiss').click();
});

Then('the settings request card is hidden', async ({ page }) => {
	await expect(page.getByTestId('settings-request')).not.toBeVisible();
});
