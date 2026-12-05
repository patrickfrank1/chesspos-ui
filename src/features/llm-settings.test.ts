import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { findLlmProvider, isLlmProviderId } from '../lib/llm/providers.js';
import {
	DEFAULT_LLM_SETTINGS,
	loadLlmSettings,
	normalizeLlmSettings,
	saveLlmSettings,
	type LlmSettings
} from '../lib/llm/settings.js';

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

function providerInfo(id: string) {
	if (!isLlmProviderId(id)) throw new Error(`Unknown provider: ${id}`);
	return findLlmProvider(id);
}

describeFeature(feature, ({ Scenario }) => {
	let settings: LlmSettings;
	let storage = memoryStorage();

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

		And('the engine depth is {int}', (_ctx, depth: number) => {
			expect(settings.engine.depth).toBe(depth);
		});

		And('the system prompt is not empty', () => {
			expect(settings.systemPrompt.trim().length).toBeGreaterThan(0);
		});
	});

	Scenario('Normalize hand-edited settings', ({ Given, When, Then, And }) => {
		Given('saved LLM settings with an unknown provider and depth 900', () => {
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

		And('the engine depth is {int}', (_ctx, depth: number) => {
			expect(settings.engine.depth).toBe(depth);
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
