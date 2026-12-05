import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import {
	DEFAULT_ENGINE,
	ENGINE_FAMILIES,
	ENGINES,
	engineAssets,
	findEngine,
	selectVariant,
	threadsAvailable,
	type EngineId
} from '../lib/engine/engines.js';
import { LC0_NETWORKS, LC0_NETWORK_GROUPS, type Lc0NetworkId } from '../lib/engine/lc0.js';
import { EngineClient, type EngineStatus } from '../lib/engine/client.svelte.js';
import { workerUrl } from '../lib/engine/worker.js';
import { FakeWorker } from './support/engine.js';

const feature = await loadFeature('./engine-delivery.feature');

function expectEngine(
	engineId: EngineId,
	isolated: boolean,
	script: string,
	network: Lc0NetworkId = 'embedded'
) {
	expect(engineAssets(findEngine(engineId), isolated, network).script).toBe(script);
	expect(workerUrl(engineAssets(findEngine(engineId), isolated, network))).toContain(script);
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Use the multi-threaded engine on an isolated page', ({ Given, When, Then, And }) => {
		let isolated = false;
		let engineId: EngineId = 'lite';

		Given('the page is cross-origin isolated', () => {
			isolated = true;
		});

		When('I choose the {string} engine', (_ctx, id: string) => {
			engineId = id as EngineId;
		});

		Then('the worker uses the {string} script', (_ctx, script: string) => {
			expectEngine(engineId, isolated, script);
		});

		And('the worker loads {string}', (_ctx, wasm: string) => {
			expect(engineAssets(findEngine(engineId), isolated).wasm).toContain(wasm);
		});

		And('threads are available', () => {
			expect(selectVariant(isolated)).toBe('multi');
			expect(threadsAvailable(isolated)).toBe(true);
		});
	});

	Scenario('Fall back to the single-threaded engine', ({ Given, When, Then, And }) => {
		let isolated = true;
		let engineId: EngineId = 'lite';

		Given('the page is not cross-origin isolated', () => {
			isolated = false;
		});

		When('I choose the {string} engine', (_ctx, id: string) => {
			engineId = id as EngineId;
		});

		Then('the worker uses the {string} script', (_ctx, script: string) => {
			expectEngine(engineId, isolated, script);
		});

		And('the worker loads {string}', (_ctx, wasm: string) => {
			expect(engineAssets(findEngine(engineId), isolated).wasm).toContain(wasm);
		});

		And('threads are not available', () => {
			expect(selectVariant(isolated)).toBe('single');
			expect(threadsAvailable(isolated)).toBe(false);
		});
	});

	Scenario('Report when the engine is ready', ({ Given, When, Then, And }) => {
		const worker = new FakeWorker();
		let client: EngineClient;

		Given('a fake engine worker', () => {
			expect(worker.sent).toEqual([]);
		});

		When('the engine starts', () => {
			client = new EngineClient(findEngine('lite'), false, () => worker);
			client.start();
		});

		Then('the engine status is {string}', (_ctx, status: string) => {
			expect(client.status).toBe(status as EngineStatus);
		});

		When('the worker announces itself as {string}', (_ctx, name: string) => {
			worker.send(`id name ${name}`);
		});

		And('the worker finishes the UCI handshake', () => {
			worker.send('uciok');
		});

		Then('the engine asks the worker to check that it is ready', () => {
			expect(worker.sent).toContain('isready');
		});

		When('the worker confirms that it is ready', () => {
			worker.send('readyok');
		});

		Then('the engine becomes ready', () => {
			expect(client.status).toBe('ready');
		});

		And('the engine name is {string}', (_ctx, name: string) => {
			expect(client.name).toBe(name);
		});
	});

	Scenario('Report an engine that fails to start', ({ Given, When, Then, And }) => {
		const worker = new FakeWorker();
		let client: EngineClient;

		Given('a fake engine worker', () => {
			expect(worker.sent).toEqual([]);
		});

		When('the engine starts', () => {
			client = new EngineClient(findEngine('lite'), false, () => worker);
			client.start();
		});

		And('the worker fails with {string}', (_ctx, message: string) => {
			worker.fail(message);
		});

		Then('the engine status is {string}', (_ctx, status: string) => {
			expect(client.status).toBe(status as EngineStatus);
		});

		And('the engine error is {string}', (_ctx, message: string) => {
			expect(client.error).toBe(message);
		});
	});

	Scenario('The catalogue offers the two engines', ({ Given, When, Then, And }) => {
		Given('the engine catalogue', () => {
			expect(ENGINES.length).toBeGreaterThanOrEqual(2);
		});

		When('I look at the default engine', () => {
			expect(findEngine(DEFAULT_ENGINE).id).toBe(DEFAULT_ENGINE);
		});

		Then('the default engine is {string}', (_ctx, name: string) => {
			expect(findEngine(DEFAULT_ENGINE).name).toBe(name);
		});

		And('the catalogue offers {string}', (_ctx, name: string) => {
			expect(ENGINES.map((engine) => engine.name)).toContain(name);
		});
	});

	Scenario('The catalogue offers Leela Chess Zero', ({ Given, Then }) => {
		Given('the engine catalogue', () => {
			expect(ENGINES.length).toBeGreaterThanOrEqual(2);
		});

		Then('the catalogue offers {string}', (_ctx, name: string) => {
			expect(ENGINES.map((engine) => engine.name)).toContain(name);
		});
	});

	Scenario('Describe every choice', ({ Given, Then, And }) => {
		Given('the engine catalogue', () => {
			expect(ENGINE_FAMILIES.length).toBeGreaterThanOrEqual(2);
		});

		Then('every engine family has a description and a size', () => {
			for (const family of ENGINE_FAMILIES) {
				expect(family.description.length).toBeGreaterThan(10);
				expect(family.size.length).toBeGreaterThan(0);
			}
		});

		And('every Leela network has a description and a download size', () => {
			for (const network of LC0_NETWORKS) {
				expect(network.description.length).toBeGreaterThan(10);
				expect(network.size).toMatch(/\d/);
			}
		});

		And('every Leela network belongs to a group', () => {
			const grouped = LC0_NETWORK_GROUPS.flatMap((group) => group.networks);
			expect(grouped).toHaveLength(LC0_NETWORKS.length);

			for (const group of LC0_NETWORK_GROUPS) {
				expect(group.label.length).toBeGreaterThan(0);
			}
		});
	});

	Scenario('Use Leela Chess Zero with its small ONNX model', ({ Given, When, Then, And }) => {
		let isolated = false;
		let engineId: EngineId = 'lite';
		const network: Lc0NetworkId = 'embedded';
		const assets = () => engineAssets(findEngine(engineId), isolated, network);

		Given('the page is cross-origin isolated', () => {
			isolated = true;
		});

		When('I choose the {string} engine', (_ctx, id: string) => {
			engineId = id as EngineId;
		});

		Then('the worker uses the {string} script', (_ctx, script: string) => {
			expectEngine(engineId, isolated, script, network);
		});

		And('the worker is a module', () => {
			expect(assets().module).toBe(true);
		});

		And('the worker loads {string}', (_ctx, wasm: string) => {
			expect(assets().wasm).toContain(wasm);
		});

		And('the worker uses the {string} network', (_ctx, id: string) => {
			expect(network).toBe(id);
			expect(assets().init?.network).toBeUndefined();
		});

		And('the worker model is {string}', (_ctx, model: string) => {
			expect(assets().init?.onnx).toBe(model);
		});
	});

	Scenario('Use a Maia network', ({ Given, When, Then, And }) => {
		let isolated = false;
		let engineId: EngineId = 'lite';
		let network: Lc0NetworkId = 'embedded';
		const assets = () => engineAssets(findEngine(engineId), isolated, network);

		Given('the page is cross-origin isolated', () => {
			isolated = true;
		});

		When('I choose the {string} engine with the {string} network', (_ctx, id, chosen) => {
			engineId = id as EngineId;
			network = chosen as Lc0NetworkId;
		});

		Then('the worker uses the {string} script', (_ctx, script: string) => {
			expectEngine(engineId, isolated, script, network);
		});

		And('the worker is a module', () => {
			expect(assets().module).toBe(true);
		});

		And('the worker network is {string}', (_ctx, url: string) => {
			expect(assets().init?.network).toBe(url);
		});

		And('the worker model is {string}', (_ctx, model: string) => {
			expect(assets().init?.onnx).toBe(model);
		});
	});

	Scenario('Use the large Leela network for stronger play', ({ Given, When, Then, And }) => {
		let isolated = false;
		let engineId: EngineId = 'lite';
		let network: Lc0NetworkId = 'embedded';
		const assets = () => engineAssets(findEngine(engineId), isolated, network);

		Given('the page is cross-origin isolated', () => {
			isolated = true;
		});

		When('I choose the {string} engine with the {string} network', (_ctx, id, chosen) => {
			engineId = id as EngineId;
			network = chosen as Lc0NetworkId;
		});

		Then('the worker network is {string}', (_ctx, url: string) => {
			expect(assets().init?.network).toBe(url);
		});

		And('the worker model is {string}', (_ctx, model: string) => {
			expect(assets().init?.onnx).toBe(model);
		});
	});

	Scenario('Refuse to start Leela without cross-origin isolation', ({ Given, When, Then, And }) => {
		const worker = new FakeWorker();
		let client: EngineClient;

		Given('a fake engine worker', () => {
			expect(worker.sent).toEqual([]);
		});

		When('I start Leela on a page without cross-origin isolation', () => {
			client = new EngineClient(findEngine('lc0'), false, () => worker);
			client.start();
		});

		Then('the engine status is {string}', (_ctx, status: string) => {
			expect(client.status).toBe(status as EngineStatus);
		});

		And('the engine error mentions {string}', (_ctx, text: string) => {
			expect(client.error).toContain(text);
		});
	});
});
