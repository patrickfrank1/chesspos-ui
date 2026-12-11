import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

const REPLY = 'White has a slight space advantage.';

const SSE_REPLY = [
	'data: {"type":"start"}',
	'',
	'data: {"type":"text-start","id":"text-1"}',
	'',
	`data: {"type":"text-delta","id":"text-1","delta":${JSON.stringify(REPLY)}}`,
	'',
	'data: {"type":"text-end","id":"text-1"}',
	'',
	'data: {"type":"finish"}',
	'',
	'data: [DONE]',
	'',
	''
].join('\n');

const PROVIDER_IDS: Record<string, string> = {
	OpenAI: 'openai',
	DeepSeek: 'deepseek',
	'Moonshot AI (Kimi)': 'moonshot',
	'Z.AI (GLM)': 'zai',
	'Custom (OpenAI-compatible)': 'custom'
};

Given('the chat API returns a streamed reply', async ({ page }) => {
	await page.route('**/api/chat', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'text/event-stream',
			body: SSE_REPLY
		});
	});
});

When('I return to the Explanations tab', async ({ page }) => {
	await page.getByTestId('tab-explanations').click();
});

When('I send {string}', async ({ page }, text: string) => {
	const input = page.getByTestId('explanation-input');
	await input.fill(text);
	const send = page.getByTestId('explanation-send');
	await expect(send).toBeEnabled();
	await send.click();
});

When('I reset the explanation chat', async ({ page }) => {
	await page.getByTestId('explanation-reset').click();
});

let downloadedConversation = '';

When('I download the conversation as HTML', async ({ page }) => {
	const downloadPromise = page.waitForEvent('download');
	await page.getByTestId('explanation-export').click();
	const download = await downloadPromise;
	const path = await download.path();
	if (!path) throw new Error('The HTML download did not produce a local file.');
	downloadedConversation = readFileSync(path, 'utf8');
});

When('I open the LLM settings', async ({ page }) => {
	await page.getByTestId('llm-settings').click();
});

When('I reopen the LLM settings', async ({ page }) => {
	await page.getByTestId('llm-settings').click();
});

When('I delete the stored API key', async ({ page }) => {
	await page.getByTestId('llm-delete-key').click();
});

When('I choose the {string} provider', async ({ page }, label: string) => {
	const id = PROVIDER_IDS[label];
	if (!id) throw new Error(`Unknown provider label: ${label}`);
	await page.getByTestId('llm-provider').click();
	await page.getByTestId(`llm-provider-${id}`).click();
});

When('I set the model to {string}', async ({ page }, model: string) => {
	await page.getByTestId('llm-model').fill(model);
});

When('I set the API key to {string}', async ({ page }, key: string) => {
	await page.getByTestId('llm-api-key').fill(key);
});

When('I apply the LLM settings', async ({ page }) => {
	await page.getByTestId('llm-apply').click();
	await expect(page.getByTestId('llm-apply')).not.toBeVisible();
});

Then('the explanation chat is visible', async ({ page }) => {
	await expect(page.getByTestId('explanation-panel')).toBeVisible();
});

Then('the chat input is visible', async ({ page }) => {
	await expect(page.getByTestId('explanation-input')).toBeVisible();
});

Then('the LLM settings button is visible', async ({ page }) => {
	await expect(page.getByTestId('llm-settings')).toBeVisible();
});

Then('the engine context card is visible', async ({ page }) => {
	await expect(page.getByTestId('explanation-context')).toBeVisible();
});

Then('the chat shows my message {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('chat-message-user').last()).toContainText(text);
});

Then('the chat shows the coach reply {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('chat-message-assistant').last()).toContainText(text, {
		timeout: 30000
	});
});

Then('the chat still shows the coach reply {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('chat-message-assistant').last()).toContainText(text);
});

Then('the chat shows the empty state', async ({ page }) => {
	await expect(page.getByText('Ask about this position')).toBeVisible();
});

Then(
	'the downloaded conversation is a standalone HTML document containing {string}',
	async ({ page }, text: string) => {
		await expect(page.getByTestId('explanation-panel')).toBeVisible();
		expect(downloadedConversation).toContain('<!doctype html>');
		expect(downloadedConversation).toContain('<style>');
		expect(downloadedConversation).toContain(text);
	}
);

Then('the LLM status shows {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('llm-status')).toContainText(text);
});

Then('localStorage does not contain {string}', async ({ page }, text: string) => {
	const stored = await page.evaluate(() => JSON.stringify(localStorage));
	expect(stored).not.toContain(text);
});

Then('localStorage contains {string}', async ({ page }, text: string) => {
	const stored = await page.evaluate(() => JSON.stringify(localStorage));
	expect(stored).toContain(text);
});

Then('the API key storage notice is visible', async ({ page }) => {
	await expect(page.getByTestId('llm-api-key-info')).toContainText('stored locally');
});
