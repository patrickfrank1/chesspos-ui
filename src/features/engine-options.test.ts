import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { EngineClient } from '../lib/engine/client.svelte.js';
import { findEngine, type EngineId } from '../lib/engine/engines.js';
import { FakeWorker, START_FEN } from './support/engine.js';

const feature = await loadFeature('./engine-options.feature');

class FakeEngine {
	worker = new FakeWorker();
	client: EngineClient;
	hash = 0;
	threads = 0;

	constructor(
		isolated = false,
		maxThreads?: number,
		engineId: EngineId = 'lite',
		options: string[] = []
	) {
		this.client = new EngineClient(findEngine(engineId), isolated, () => this.worker);
		this.client.start();
		for (const option of options) this.worker.send(option);
		if (maxThreads !== undefined) {
			this.worker.send(`option name Threads type spin default 1 min 1 max ${maxThreads}`);
		}
		this.worker.send('uciok');
		this.worker.send('readyok');
	}
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Apply the memory and thread options', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready multi-threaded fake engine', () => {
			engine = new FakeEngine(true);
			expect(engine.client.status).toBe('ready');
		});

		When(
			'I analyse the starting position with {int} MB of memory and {int} threads',
			(_ctx, hash: number, threads: number) => {
				engine.hash = hash;
				engine.threads = threads;
				engine.client.analyse(START_FEN, { depth: 12, multipv: 1, hash, threads });
			}
		);

		Then('the worker receives the memory option', () => {
			expect(engine.worker.sent).toContain(`setoption name Hash value ${engine.hash}`);
		});

		And('the worker receives the thread option', () => {
			expect(engine.worker.sent).toContain(`setoption name Threads value ${engine.threads}`);
		});
	});

	Scenario('Do not send threads to a single-threaded engine', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine(false);
		});

		When(
			'I analyse the starting position with {int} MB of memory and {int} threads',
			(_ctx, hash: number, threads: number) => {
				engine.hash = hash;
				engine.threads = threads;
				engine.client.analyse(START_FEN, { depth: 12, multipv: 1, hash, threads });
			}
		);

		Then('the worker receives the memory option', () => {
			expect(engine.worker.sent).toContain(`setoption name Hash value ${engine.hash}`);
		});

		And('the worker has not asked for threads', () => {
			expect(engine.worker.sent.some((line) => line.includes('Threads'))).toBe(false);
		});
	});

	Scenario('Do not send a hash or threads to Leela', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready Leela fake engine', () => {
			engine = new FakeEngine(true, undefined, 'lc0');
			expect(engine.client.status).toBe('ready');
		});

		When(
			'I analyse the starting position with {int} MB of memory and {int} threads',
			(_ctx, hash: number, threads: number) => {
				engine.hash = hash;
				engine.threads = threads;
				engine.client.analyse(START_FEN, { depth: 12, multipv: 1, hash, threads });
			}
		);

		Then('the worker has not asked for a hash', () => {
			expect(engine.worker.sent.some((line) => line.includes('Hash'))).toBe(false);
		});

		And('the worker has not asked for threads', () => {
			expect(engine.worker.sent.some((line) => line.includes('Threads'))).toBe(false);
		});
	});

	Scenario('Ask Leela for its extra statistics', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready Leela fake engine with the extra statistics options', () => {
			engine = new FakeEngine(true, undefined, 'lc0', [
				'option name UCI_ShowWDL type check default false',
				'option name UCI_ShowMovesLeft type check default false',
				'option name UCI_ShowEPS type check default false'
			]);
			expect(engine.client.status).toBe('ready');
		});

		When(
			'I analyse the starting position with a limit of {int} lines at depth {int}',
			(_ctx, lines: number, depth: number) => {
				engine.client.analyse(START_FEN, { depth, multipv: lines });
			}
		);

		Then('the worker turns on the WDL option', () => {
			expect(engine.worker.sent).toContain('setoption name UCI_ShowWDL value true');
		});

		And('the worker turns on the moves-left option', () => {
			expect(engine.worker.sent).toContain('setoption name UCI_ShowMovesLeft value true');
		});

		And('the worker turns on the EPS option', () => {
			expect(engine.worker.sent).toContain('setoption name UCI_ShowEPS value true');
		});
	});

	Scenario('Read the thread limit from the engine', ({ Given, Then }) => {
		let engine: FakeEngine;

		Given('a fake engine that allows {int} threads', (_ctx, max: number) => {
			engine = new FakeEngine(true, max);
		});

		Then('the thread limit is {int}', (_ctx, max: number) => {
			expect(engine.client.maxThreads).toBe(max);
		});
	});

	Scenario('Never offer more than 32 threads', ({ Given, Then }) => {
		let engine: FakeEngine;

		Given('a fake engine that allows {int} threads', (_ctx, max: number) => {
			engine = new FakeEngine(true, max);
		});

		Then('the thread limit is {int}', (_ctx, max: number) => {
			expect(engine.client.maxThreads).toBe(max);
		});
	});

	Scenario('Keep the raw engine output', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
		});

		When('the engine sends {string}', (_ctx, line: string) => {
			engine.worker.send(line);
		});

		Then('the raw log contains the engine line', () => {
			expect(engine.client.raw).toContain('< info depth 1 multipv 1 pv e2e4');
		});

		And('the raw log contains the UCI handshake', () => {
			expect(engine.client.raw).toContain('> uci');
		});
	});
});
