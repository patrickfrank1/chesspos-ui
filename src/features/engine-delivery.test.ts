import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import {
	DEFAULT_ENGINE,
	ENGINES,
	engineAssets,
	findEngine,
	selectVariant,
	threadsAvailable,
	type EngineId
} from '../lib/engine/engines.js';
import { EngineClient, type EngineStatus } from '../lib/engine/client.svelte.js';
import { workerUrl, type WorkerLike } from '../lib/engine/worker.js';

const feature = await loadFeature('./engine-delivery.feature');

class FakeWorker implements WorkerLike {
	onmessage: ((event: MessageEvent<string>) => void) | null = null;
	onerror: ((event: ErrorEvent) => void) | null = null;
	sent: string[] = [];

	postMessage(message: string) {
		this.sent.push(message);
	}

	terminate() {
		this.sent.push('terminate');
	}

	send(line: string) {
		this.onmessage?.({ data: line } as MessageEvent<string>);
	}

	fail(message: string) {
		this.onerror?.({ message } as ErrorEvent);
	}
}

function expectEngine(engineId: EngineId, isolated: boolean, script: string) {
	expect(engineAssets(findEngine(engineId), isolated).script).toBe(script);
	expect(workerUrl(engineAssets(findEngine(engineId), isolated))).toContain(script);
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
});
