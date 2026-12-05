import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { generateText } from 'ai';
import { createServer, type Server } from 'node:http';
import { afterAll, expect } from 'vitest';
import { createLanguageModel } from '../lib/llm/model.js';

const feature = await loadFeature('./llm-provider.feature');

let activeServer: Server | null = null;

afterAll(async () => {
	if (!activeServer) return;
	await new Promise<void>((resolve) => activeServer?.close(() => resolve()));
	activeServer = null;
});

describeFeature(feature, ({ Scenario }) => {
	let baseUrl = '';
	let authorization = '';
	let reply = '';
	let error: unknown;

	Scenario('Call an OpenAI-compatible provider', ({ Given, When, Then, And }) => {
		Given('a local OpenAI-compatible server', async () => {
			const server = createServer((request, response) => {
				authorization = request.headers.authorization ?? '';
				request.resume();
				request.on('end', () => {
					response.writeHead(200, { 'content-type': 'application/json' });
					response.end(
						JSON.stringify({
							id: 'chatcmpl-test',
							object: 'chat.completion',
							created: 0,
							model: 'test-model',
							choices: [
								{
									index: 0,
									message: { role: 'assistant', content: 'Hello from the mock' },
									finish_reason: 'stop'
								}
							],
							usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }
						})
					);
				});
			});
			activeServer = server;

			await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
			const address = server.address();
			if (!address || typeof address === 'string') throw new Error('The mock server has no port.');
			baseUrl = `http://127.0.0.1:${address.port}/v1`;
		});

		When('the custom provider generates text', async () => {
			const model = await createLanguageModel({
				provider: 'custom',
				model: 'test-model',
				baseUrl,
				apiKey: 'test-key'
			});
			const result = await generateText({ model, prompt: 'Say hello.', maxRetries: 0 });
			reply = result.text;
		});

		Then('the reply is {string}', (_ctx, expected: string) => {
			expect(reply).toBe(expected);
		});

		And('the request used the configured API key', () => {
			expect(authorization).toBe('Bearer test-key');
		});
	});

	Scenario('Require a base URL for the custom provider', ({ Given, When, Then }) => {
		Given('a custom provider without a base URL', () => {
			error = undefined;
		});

		When('the model is created', async () => {
			try {
				await createLanguageModel({
					provider: 'custom',
					model: 'test-model',
					apiKey: 'test-key'
				});
			} catch (caught) {
				error = caught;
			}
		});

		Then('it reports that a base URL is required', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toContain('base URL');
		});
	});
});
