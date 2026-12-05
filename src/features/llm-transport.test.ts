import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import type { ChatTransport, UIMessage, UIMessageChunk } from 'ai';
import { expect } from 'vitest';
import { resolveApiKey } from '../lib/llm/model.js';
import { ResilientChatTransport, ServerUnavailableError } from '../lib/llm/transport.js';

const feature = await loadFeature('./llm-transport.feature');

function emptyStream(): ReadableStream<UIMessageChunk> {
	return new ReadableStream({
		start(controller) {
			controller.close();
		}
	});
}

class FakeTransport implements ChatTransport<UIMessage> {
	calls = 0;

	constructor(
		private readonly result: { stream?: ReadableStream<UIMessageChunk>; error?: Error } = {}
	) {}

	sendMessages(): Promise<ReadableStream<UIMessageChunk>> {
		this.calls += 1;
		if (this.result.error) return Promise.reject(this.result.error);
		return Promise.resolve(this.result.stream ?? emptyStream());
	}

	reconnectToStream(): Promise<null> {
		return Promise.resolve(null);
	}
}

const SEND_OPTIONS = {
	trigger: 'submit-message',
	chatId: 'test-chat',
	messageId: undefined,
	messages: [],
	abortSignal: undefined,
	body: {}
} as Parameters<ChatTransport<UIMessage>['sendMessages']>[0];

describeFeature(feature, ({ Scenario }) => {
	let server: FakeTransport;
	let direct: FakeTransport;
	let resilient: ResilientChatTransport;
	let fallbackMessage = '';
	let env: Record<string, string | undefined> = {};
	let resolved: string | undefined;

	Scenario('Use the server proxy when it streams', ({ Given, When, Then, And }) => {
		Given('a server transport that returns a stream', () => {
			server = new FakeTransport({ stream: emptyStream() });
			direct = new FakeTransport({ stream: emptyStream() });
			resilient = new ResilientChatTransport({ server, direct });
		});

		When('the resilient transport sends a message', async () => {
			await resilient.sendMessages(SEND_OPTIONS);
		});

		Then('the server transport was used', () => {
			expect(server.calls).toBe(1);
		});

		And('the direct transport was not used', () => {
			expect(direct.calls).toBe(0);
		});
	});

	Scenario('Fall back when the proxy is missing', ({ Given, When, Then, And }) => {
		fallbackMessage = '';

		Given('a server transport that reports the proxy is unavailable', () => {
			server = new FakeTransport({ error: new ServerUnavailableError('no route') });
		});

		And('a direct transport that returns a stream', () => {
			direct = new FakeTransport({ stream: emptyStream() });
			resilient = new ResilientChatTransport({
				server,
				direct,
				onFallback: (message) => {
					fallbackMessage = message;
				}
			});
		});

		When('the resilient transport sends a message', async () => {
			await resilient.sendMessages(SEND_OPTIONS);
		});

		Then('the direct transport was used', () => {
			expect(direct.calls).toBe(1);
		});

		And('the fallback callback was called', () => {
			expect(fallbackMessage).toBe('no route');
		});
	});

	Scenario('Propagate a provider error', ({ Given, When, Then }) => {
		Given('a server transport that throws a provider error', () => {
			server = new FakeTransport({ error: new Error('provider failed') });
			direct = new FakeTransport({ stream: emptyStream() });
			resilient = new ResilientChatTransport({ server, direct });
		});

		When('the resilient transport sends a message', async () => {
			await expect(resilient.sendMessages(SEND_OPTIONS)).rejects.toThrow('provider failed');
		});

		Then('the provider error is propagated', () => {
			expect(direct.calls).toBe(0);
		});
	});

	Scenario('Resolve an environment key for the default endpoint', ({ Given, When, Then }) => {
		Given('an environment key for OpenAI', () => {
			env = { OPENAI_API_KEY: 'env-openai' };
		});

		When('the key is resolved for the OpenAI default endpoint', () => {
			resolved = resolveApiKey({ provider: 'openai', env });
		});

		Then('the environment key is returned', () => {
			expect(resolved).toBe('env-openai');
		});
	});

	Scenario('Refuse an environment key for an unrelated endpoint', ({ Given, When, Then }) => {
		Given('an environment key for OpenAI', () => {
			env = { OPENAI_API_KEY: 'env-openai', LLM_BASE_URL: 'https://proxy.example/v1' };
		});

		When('the key is resolved for an unrelated custom endpoint', () => {
			resolved = resolveApiKey({
				provider: 'openai',
				baseUrl: 'https://unrelated.example/v1',
				env
			});
		});

		Then('no environment key is returned', () => {
			expect(resolved).toBeUndefined();
		});
	});

	Scenario('Allow an environment key for the configured endpoint', ({ Given, When, Then }) => {
		Given('an environment key for OpenAI', () => {
			env = { OPENAI_API_KEY: 'env-openai', LLM_BASE_URL: 'https://proxy.example/v1' };
		});

		When('the key is resolved for the configured custom endpoint', () => {
			resolved = resolveApiKey({ provider: 'openai', baseUrl: 'https://proxy.example/v1', env });
		});

		Then('the environment key is returned', () => {
			expect(resolved).toBe('env-openai');
		});
	});

	Scenario('Prefer a user key', ({ Given, When, Then }) => {
		Given('an environment key for OpenAI', () => {
			env = { OPENAI_API_KEY: 'env-openai' };
		});

		When('the key is resolved with a user key', () => {
			resolved = resolveApiKey({ provider: 'openai', userKey: 'user-key', env });
		});

		Then('the user key is returned', () => {
			expect(resolved).toBe('user-key');
		});
	});
});
