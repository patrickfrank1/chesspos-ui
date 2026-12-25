import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { EngineClient, SearchSettings } from '../lib/engine/client.svelte.js';
import type { EngineId } from '../lib/engine/engines.js';
import { DEFAULT_LC0_NETWORK } from '../lib/engine/lc0.js';
import type { AnalysisRequest } from '../lib/llm/analysis-cache.js';
import type { EngineContext } from '../lib/llm/context.js';
import { EngineService } from '../lib/engine/engine-service.svelte.js';

const feature = await loadFeature('./engine-service.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const OTHER_FEN = 'b2r3r/k4p1p/p2q1np1/NppP4/3p1Q2/P4PPB/1PP4P/1K1RR3 w - - 1 24';

interface FakeClient extends EngineClient {
	calls: {
		analyse: { fen: string; settings: SearchSettings }[];
		pause: number;
		resume: number;
		start: number;
		dispose: number;
	};
	finish(fen?: string): void;
}

function makeFakeClient(engine: EngineId, autoFinish = true): FakeClient {
	const calls: FakeClient['calls'] = { analyse: [], pause: 0, resume: 0, start: 0, dispose: 0 };
	const client = {
		status: 'idle',
		name: 'Stockfish 19',
		error: '',
		search: 'idle',
		lines: [],
		raw: [],
		download: null,
		maxThreads: 1,
		fen: '',
		network: DEFAULT_LC0_NETWORK,
		engine: { id: engine, name: 'Stockfish 19', kind: 'stockfish' },
		variant: 'single',
		calls,
		start() {
			calls.start += 1;
			client.status = 'ready';
		},
		analyse(fen: string, settings: SearchSettings) {
			calls.analyse.push({ fen, settings });
			client.fen = fen;
			client.lines = [];
			client.search = 'searching';
			if (autoFinish) client.finish(fen);
		},
		pause() {
			calls.pause += 1;
			client.search = 'paused';
		},
		resume() {
			calls.resume += 1;
			client.search = 'searching';
		},
		dispose() {
			calls.dispose += 1;
		},
		finish(fen = client.fen) {
			client.fen = fen;
			client.lines = [
				{
					multipv: 1,
					depth: 12,
					score: { kind: 'cp', value: 20 },
					pv: ['e2e4', 'e7e5']
				}
			];
			client.search = 'idle';
		}
	} as unknown as FakeClient;
	return client;
}

function request(engine: EngineId = 'lite', depth = 12): AnalysisRequest {
	return {
		engine,
		network: DEFAULT_LC0_NETWORK,
		depth,
		multipv: 1,
		hash: 64,
		threads: 1
	};
}

describeFeature(feature, ({ Scenario }) => {
	let service: EngineService;
	let fake: FakeClient;
	let previous: FakeClient;
	let result: EngineContext | null;
	let error: unknown;
	let pending: Promise<EngineContext> | null;

	const makeService = (engine: EngineId = 'lite', autoFinish = true) => {
		let created: FakeClient | null = null;
		service = new EngineService({
			engine,
			network: DEFAULT_LC0_NETWORK,
			isolated: false,
			clientFactory: (engineConfig) => {
				created = makeFakeClient(engineConfig.id, autoFinish);
				fake = created;
				return created;
			}
		});
	};

	Scenario('Configure the engine worker', ({ Given, Then, And }) => {
		Given('an engine service configured with the {string} engine', (_ctx, engine: string) => {
			makeService(engine as EngineId);
		});

		Then('the service uses the {string} engine', (_ctx, engine: string) => {
			expect(service.getClient()?.engine.id).toBe(engine);
		});

		And('the worker has been started', () => {
			expect(fake.calls.start).toBe(1);
			expect(fake.status).toBe('ready');
		});
	});

	Scenario('Recreate the worker when the engine build changes', ({ Given, When, Then, And }) => {
		Given('an engine service configured with the {string} engine', (_ctx, engine: string) => {
			makeService(engine as EngineId);
			previous = fake;
		});

		When('the service is configured with the {string} engine', (_ctx, engine: string) => {
			service.configure(engine as EngineId, DEFAULT_LC0_NETWORK);
		});

		Then('the service uses the {string} engine', (_ctx, engine: string) => {
			expect(service.getClient()?.engine.id).toBe(engine);
		});

		And('the previous worker was disposed', () => {
			expect(previous.calls.dispose).toBe(1);
		});
	});

	Scenario('Reject a request for another engine', ({ Given, When, Then }) => {
		Given('an engine service configured with the {string} engine', (_ctx, engine: string) => {
			makeService(engine as EngineId);
		});

		When('the coach requests the {string} engine', async (_ctx, engine: string) => {
			try {
				await service.analyse(START_FEN, request(engine as EngineId));
			} catch (caught) {
				error = caught;
			}
		});

		Then('the request is rejected as a different engine', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/configured analysis engine/i);
		});
	});

	Scenario('Reuse a running live analysis for the same position', ({ Given, When, Then, And }) => {
		Given('an engine service with a running live analysis', () => {
			makeService('lite', false);
			service.startLive(START_FEN, request());
		});

		When('the coach requests the same position analysis', () => {
			pending = service.analyse(START_FEN, request());
		});

		Then('the running analysis is completed', async () => {
			fake.finish(START_FEN);
			result = await pending;
			expect(result?.lines).toHaveLength(1);
		});

		And('only one engine search was started', () => {
			expect(fake.calls.analyse).toHaveLength(1);
		});
	});

	Scenario('Restore live analysis after a coach job', ({ Given, When, Then, And }) => {
		Given('an engine service with a running live analysis', () => {
			makeService('lite', false);
			service.startLive(START_FEN, request());
		});

		When('the coach requests an analysis for a different position', async () => {
			fake.finish(START_FEN);
			const originalAuto = fake.analyse.bind(fake);
			fake.analyse = (fen: string, settings: SearchSettings) => {
				originalAuto(fen, settings);
				fake.finish(fen);
			};
			result = await service.analyse(OTHER_FEN, request());
		});

		Then('the coach job finishes with an engine line', () => {
			expect(result?.lines).toHaveLength(1);
		});

		And('the live analysis is started again', () => {
			const fenCalls = fake.calls.analyse.map((call) => call.fen);
			expect(fenCalls).toEqual([START_FEN, OTHER_FEN, START_FEN]);
		});
	});
});
