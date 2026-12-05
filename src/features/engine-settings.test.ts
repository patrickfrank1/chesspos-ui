import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { Lc0NetworkId } from '../lib/engine/lc0.js';
import {
	DEFAULT_SETTINGS,
	SETTINGS_KEY,
	loadSettings,
	saveSettings,
	type AnalysisSettings
} from '../lib/engine/settings.js';

const feature = await loadFeature('./engine-settings.feature');

class MemoryStorage {
	data = new Map<string, string>();

	getItem(key: string) {
		return this.data.get(key) ?? null;
	}

	setItem(key: string, value: string) {
		this.data.set(key, value);
	}
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Use sensible defaults', ({ Given, When, Then, And }) => {
		const storage = new MemoryStorage();
		let settings: AnalysisSettings;

		Given('an empty settings store', () => {
			expect(storage.getItem(SETTINGS_KEY)).toBeNull();
		});

		When('I load the settings', () => {
			settings = loadSettings(storage);
		});

		Then('the engine is {string}', (_ctx, engine: string) => {
			expect(settings.engine).toBe(engine);
		});

		And('unlimited depth is off', () => {
			expect(settings.infinite).toBe(false);
		});

		And('the depth is {int}', (_ctx, depth: number) => {
			expect(settings.depth).toBe(depth);
		});

		And('there is {int} line', (_ctx, lines: number) => {
			expect(settings.multipv).toBe(lines);
		});

		And('the memory is {int} MB', (_ctx, memory: number) => {
			expect(settings.hash).toBe(memory);
		});

		And('the raw view is off', () => {
			expect(settings.raw).toBe(false);
		});
	});

	Scenario('Clamp saved values to the allowed ranges', ({ Given, When, Then, And }) => {
		const storage = new MemoryStorage();
		let settings: AnalysisSettings;

		Given(
			'saved settings with depth {int}, {int} lines and {int} MB of memory',
			(_ctx, depth: number, lines: number, memory: number) => {
				storage.setItem(
					SETTINGS_KEY,
					JSON.stringify({ ...DEFAULT_SETTINGS, depth, multipv: lines, hash: memory })
				);
			}
		);

		When('I load the settings', () => {
			settings = loadSettings(storage);
		});

		Then('the depth is {int}', (_ctx, depth: number) => {
			expect(settings.depth).toBe(depth);
		});

		And('there are {int} lines', (_ctx, lines: number) => {
			expect(settings.multipv).toBe(lines);
		});

		And('the memory is {int} MB', (_ctx, memory: number) => {
			expect(settings.hash).toBe(memory);
		});
	});

	Scenario('Remember the settings', ({ Given, When, Then, And }) => {
		const storage = new MemoryStorage();
		let settings: AnalysisSettings;

		Given('an empty settings store', () => {
			expect(storage.getItem(SETTINGS_KEY)).toBeNull();
		});

		When('I save settings with {int} lines and the raw view on', (_ctx, lines: number) => {
			saveSettings({ ...DEFAULT_SETTINGS, multipv: lines, raw: true }, storage);
		});

		And('I load the settings', () => {
			settings = loadSettings(storage);
		});

		Then('there are {int} lines', (_ctx, lines: number) => {
			expect(settings.multipv).toBe(lines);
		});

		And('the raw view is on', () => {
			expect(settings.raw).toBe(true);
		});
	});

	Scenario('Remember unlimited depth', ({ Given, When, Then, And }) => {
		const storage = new MemoryStorage();
		let settings: AnalysisSettings;

		Given('an empty settings store', () => {
			expect(storage.getItem(SETTINGS_KEY)).toBeNull();
		});

		When('I save settings with unlimited depth', () => {
			saveSettings({ ...DEFAULT_SETTINGS, infinite: true }, storage);
		});

		And('I load the settings', () => {
			settings = loadSettings(storage);
		});

		Then('unlimited depth is on', () => {
			expect(settings.infinite).toBe(true);
		});
	});

	Scenario('Default to the embedded Leela network', ({ Given, When, Then }) => {
		const storage = new MemoryStorage();
		let settings: AnalysisSettings;

		Given('an empty settings store', () => {
			expect(storage.getItem(SETTINGS_KEY)).toBeNull();
		});

		When('I load the settings', () => {
			settings = loadSettings(storage);
		});

		Then('the network is {string}', (_ctx, network: string) => {
			expect(settings.network).toBe(network);
		});
	});

	Scenario('Remember the Leela network', ({ Given, When, Then, And }) => {
		const storage = new MemoryStorage();
		let settings: AnalysisSettings;

		Given('an empty settings store', () => {
			expect(storage.getItem(SETTINGS_KEY)).toBeNull();
		});

		When('I save settings with the {string} network', (_ctx, network: string) => {
			saveSettings({ ...DEFAULT_SETTINGS, network: network as Lc0NetworkId }, storage);
		});

		And('I load the settings', () => {
			settings = loadSettings(storage);
		});

		Then('the network is {string}', (_ctx, network: string) => {
			expect(settings.network).toBe(network);
		});
	});

	Scenario('Ignore an unknown Leela network', ({ Given, When, Then }) => {
		const storage = new MemoryStorage();
		let settings: AnalysisSettings;

		Given('saved settings with the network {string}', (_ctx, network: string) => {
			storage.setItem(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, network }));
		});

		When('I load the settings', () => {
			settings = loadSettings(storage);
		});

		Then('the network is {string}', (_ctx, network: string) => {
			expect(settings.network).toBe(network);
		});
	});
});
