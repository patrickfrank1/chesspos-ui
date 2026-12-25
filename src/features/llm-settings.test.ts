import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { findLlmProvider, isLlmProviderId } from '../lib/llm/providers.js';
import {
	DEFAULT_LLM_SETTINGS,
	DEFAULT_SYSTEM_PROMPT,
	LLM_API_KEY_STORAGE_KEY,
	clearLlmApiKey,
	loadLlmApiKey,
	loadLlmSettings,
	normalizeLlmSettings,
	saveLlmApiKey,
	saveLlmSettings,
	type LlmSettings
} from '../lib/llm/settings.js';

const OLD_SYSTEM_PROMPT = `You are a chess coach explaining the current position in clear, natural language.

Use the supplied engine evaluation and the structured motif features as evidence. Do not invent moves, evaluations, squares, or features that are not present in the context. If the engine analysis is partial or unavailable, say so.

Focus on concrete plans, threats, weaknesses and piece activity rather than generic advice. Answer the user's question directly. Use algebraic notation for moves and squares. If the question refers to a different position, ask the user to navigate the board there first.`;

const feature = await loadFeature('./llm-settings.feature');

function memoryStorage(initial: string | null = null) {
	let value = initial;
	return {
		getItem: () => value,
		setItem: (_key: string, next: string) => {
			value = next;
		},
		get value() {
			return value;
		}
	};
}

function keyStorage() {
	const values = new Map<string, string>();
	return {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => {
			values.set(key, value);
		},
		removeItem: (key: string) => {
			values.delete(key);
		},
		has: (key: string) => values.has(key)
	};
}

function providerInfo(id: string) {
	if (!isLlmProviderId(id)) throw new Error(`Unknown provider: ${id}`);
	return findLlmProvider(id);
}

describeFeature(feature, ({ Scenario }) => {
	let settings: LlmSettings;
	let storage = memoryStorage();
	let keys = keyStorage();

	Scenario('Use safe defaults', ({ Given, When, Then, And }) => {
		Given('no saved LLM settings', () => {
			storage = memoryStorage();
		});

		When('the LLM settings are loaded', () => {
			settings = loadLlmSettings(storage);
		});

		Then('the provider is {string}', (_ctx, provider: string) => {
			expect(settings.provider).toBe(provider);
		});

		And('the model is {string}', (_ctx, model: string) => {
			expect(settings.model).toBe(model);
		});

		And('the settings have no engine override', () => {
			expect('engine' in settings).toBe(false);
		});

		And('the system prompt is not empty', () => {
			expect(settings.systemPrompt.trim().length).toBeGreaterThan(0);
		});
	});

	Scenario('Keep coach answer style rules in the default prompt', ({ Given, When, Then, And }) => {
		Given('no saved LLM settings', () => {
			storage = memoryStorage();
		});

		When('the LLM settings are loaded', () => {
			settings = loadLlmSettings(storage);
		});

		Then('the system prompt tells the coach to write signed scores only', () => {
			expect(settings.systemPrompt).toContain('Write scores as signed numbers only');
			expect(settings.systemPrompt).toContain('Do not append "for White"');
		});

		And('the system prompt forbids internal motif citations', () => {
			expect(settings.systemPrompt).toContain('Do not include internal motif IDs');
		});
	});

	Scenario('Ignore legacy engine settings', ({ Given, When, Then, And }) => {
		Given('saved LLM settings with an unknown provider and legacy engine settings', () => {
			storage = memoryStorage(
				JSON.stringify({ provider: 'nope', engine: { depth: 900, multipv: 99, hash: 999 } })
			);
		});

		When('the settings are normalized', () => {
			settings = normalizeLlmSettings(JSON.parse(storage.getItem() ?? '{}'));
		});

		Then('the provider is {string}', (_ctx, provider: string) => {
			expect(settings.provider).toBe(provider);
		});

		And('the settings have no engine override', () => {
			expect('engine' in settings).toBe(false);
		});
	});

	Scenario('Upgrade an old default prompt', ({ Given, When, Then }) => {
		let raw: unknown;

		Given('saved LLM settings with the old default prompt', () => {
			raw = { systemPrompt: OLD_SYSTEM_PROMPT };
		});

		When('the settings are normalized', () => {
			settings = normalizeLlmSettings(raw);
		});

		Then('the prompt is the current default', () => {
			expect(settings.systemPrompt).toBe(DEFAULT_SYSTEM_PROMPT);
		});
	});

	Scenario('Keep the API key out of persisted settings', ({ Given, When, Then }) => {
		Given('LLM settings', () => {
			settings = { ...DEFAULT_LLM_SETTINGS };
			storage = memoryStorage();
		});

		When('the settings are saved', () => {
			saveLlmSettings(settings, storage);
		});

		Then('the stored JSON has no API key', () => {
			const saved = JSON.parse(storage.value ?? '{}') as Record<string, unknown>;
			expect(saved).not.toHaveProperty('apiKey');
			expect(saved).not.toHaveProperty('key');
		});
	});

	Scenario('Persist and delete the API key', ({ Given, When, Then, And }) => {
		Given('no saved API key', () => {
			keys = keyStorage();
		});

		When('the API key {string} is saved', (_ctx, value: string) => {
			saveLlmApiKey(value, keys);
		});

		Then('the loaded API key is {string}', (_ctx, value: string) => {
			expect(loadLlmApiKey(keys)).toBe(value);
		});

		And('the key store is not empty', () => {
			expect(keys.has(LLM_API_KEY_STORAGE_KEY)).toBe(true);
		});

		When('the stored API key is cleared', () => {
			clearLlmApiKey(keys);
		});

		Then('the key store is empty', () => {
			expect(keys.has(LLM_API_KEY_STORAGE_KEY)).toBe(false);
		});
	});

	Scenario('Offer provider defaults', ({ Given, Then, And }) => {
		let provider = '';

		Given('the provider {string}', (_ctx, id: string) => {
			provider = id;
		});

		Then('the default model is {string}', (_ctx, model: string) => {
			expect(providerInfo(provider).defaultModel).toBe(model);
		});

		And('the default base URL is {string}', (_ctx, baseUrl: string) => {
			expect(providerInfo(provider).defaultBaseUrl).toBe(baseUrl);
		});
	});

	Scenario('Use a custom provider default', ({ Given, Then, And }) => {
		let provider = '';

		Given('the provider {string}', (_ctx, id: string) => {
			provider = id;
		});

		Then('the default model is {string}', (_ctx, model: string) => {
			expect(providerInfo(provider).defaultModel).toBe(model);
		});

		And('the default base URL is {string}', (_ctx, baseUrl: string) => {
			expect(providerInfo(provider).defaultBaseUrl).toBe(baseUrl);
		});
	});
});
