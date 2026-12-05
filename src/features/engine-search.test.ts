import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { EngineClient } from '../lib/engine/client.svelte.js';
import { findEngine } from '../lib/engine/engines.js';
import { FakeWorker, START_FEN, infoLine, type FakeInfo } from './support/engine.js';

const feature = await loadFeature('./engine-search.feature');

class FakeEngine {
	worker = new FakeWorker();
	client: EngineClient;

	constructor() {
		this.client = new EngineClient(findEngine('lite'), false, () => this.worker);
		this.client.start();
		this.worker.send('id name Stockfish 19 Lite WASM');
		this.worker.send('uciok');
		this.worker.send('readyok');
	}

	report(info: FakeInfo) {
		this.worker.send(infoLine(info));
	}

	finish() {
		this.worker.send('bestmove e2e4');
	}
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Start a search', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
			expect(engine.client.status).toBe('ready');
		});

		When(
			'I analyse the starting position with a limit of {int} lines at depth {int}',
			(_ctx, lines: number, depth: number) => {
				engine.client.analyse(START_FEN, { depth, multipv: lines });
			}
		);

		Then('the engine is searching', () => {
			expect(engine.client.search).toBe('searching');
		});

		And('the worker receives the starting position', () => {
			expect(engine.worker.sent).toContain(`position fen ${START_FEN}`);
		});

		And("the worker's line limit is {int}", (_ctx, lines: number) => {
			expect(engine.worker.sent).toContain(`setoption name MultiPV value ${lines}`);
		});

		And('the worker searches to depth {int}', (_ctx, depth: number) => {
			expect(engine.worker.sent).toContain(`go depth ${depth}`);
		});
	});

	Scenario('Collect the principal variation', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
		});

		When(
			'I analyse the starting position with a limit of {int} lines at depth {int}',
			(_ctx, lines: number, depth: number) => {
				engine.client.analyse(START_FEN, { depth, multipv: lines });
			}
		);

		And(
			'the engine reports depth {int} with the score {int} and the line {string}',
			(_ctx, depth: number, score: number, pv: string) => {
				engine.report({ depth, score, pv: pv.split(' ') });
			}
		);

		Then('the analysis shows a line count of {int}', (_ctx, count: number) => {
			expect(engine.client.lines).toHaveLength(count);
		});

		And('the first line is at depth {int}', (_ctx, depth: number) => {
			expect(engine.client.lines[0]?.depth).toBe(depth);
		});

		And('the first line is {string}', (_ctx, pv: string) => {
			expect(engine.client.lines[0]?.pv).toEqual(pv.split(' '));
		});
	});

	Scenario('Report several lines', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
		});

		When(
			'I analyse the starting position with a limit of {int} lines at depth {int}',
			(_ctx, lines: number, depth: number) => {
				engine.client.analyse(START_FEN, { depth, multipv: lines });
			}
		);

		And('the engine reports {int} lines at depth {int}', (_ctx, count: number, depth: number) => {
			const moves = ['e2e4', 'd2d4', 'g1f3'];

			for (let index = 1; index <= count; index += 1) {
				engine.report({ depth, score: 30 - index, multipv: index, pv: [moves[index - 1]] });
			}
		});

		Then('the analysis shows a line count of {int}', (_ctx, count: number) => {
			expect(engine.client.lines).toHaveLength(count);
		});

		And('the lines are ordered by number', () => {
			expect(engine.client.lines.map((line) => line.multipv)).toEqual([1, 2, 3]);
		});
	});

	Scenario('Restart when the position changes', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
		});

		When(
			'I analyse the starting position with a limit of {int} lines at depth {int}',
			(_ctx, lines: number, depth: number) => {
				engine.client.analyse(START_FEN, { depth, multipv: lines });
			}
		);

		And(
			'I analyse the position after {string} with a limit of {int} lines at depth {int}',
			(_ctx, position: string, lines: number, depth: number) => {
				engine.client.analyse(position, { depth, multipv: lines });
			}
		);

		Then('the worker is asked to stop', () => {
			expect(engine.worker.sent).toContain('stop');
		});

		And('the analysis shows no lines', () => {
			expect(engine.client.lines).toHaveLength(0);
		});

		When('the engine finishes the stopped search', () => {
			engine.finish();
		});

		Then('the worker receives the position after {string}', (_ctx, position: string) => {
			expect(engine.worker.sent).toContain(`position fen ${position}`);
		});
	});

	Scenario('Ignore the old search', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
		});

		When(
			'I analyse the starting position with a limit of {int} lines at depth {int}',
			(_ctx, lines: number, depth: number) => {
				engine.client.analyse(START_FEN, { depth, multipv: lines });
			}
		);

		And(
			'I analyse the position after {string} with a limit of {int} lines at depth {int}',
			(_ctx, position: string, lines: number, depth: number) => {
				engine.client.analyse(position, { depth, multipv: lines });
			}
		);

		And(
			'the engine reports depth {int} with the score {int} and the line {string}',
			(_ctx, depth: number, score: number, pv: string) => {
				engine.report({ depth, score, pv: pv.split(' ') });
			}
		);

		Then('the analysis shows no lines', () => {
			expect(engine.client.lines).toHaveLength(0);
		});
	});

	Scenario('Pause and resume', ({ Given, When, Then, And }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
		});

		When(
			'I analyse the starting position with a limit of {int} lines at depth {int}',
			(_ctx, lines: number, depth: number) => {
				engine.client.analyse(START_FEN, { depth, multipv: lines });
			}
		);

		And(
			'the engine reports depth {int} with the score {int} and the line {string}',
			(_ctx, depth: number, score: number, pv: string) => {
				engine.report({ depth, score, pv: pv.split(' ') });
			}
		);

		And('I pause the search', () => {
			engine.client.pause();
		});

		Then('the worker is asked to stop', () => {
			expect(engine.worker.sent).toContain('stop');
		});

		And('the engine is paused', () => {
			expect(engine.client.search).toBe('paused');
		});

		And('the analysis still shows {int} line', (_ctx, count: number) => {
			expect(engine.client.lines).toHaveLength(count);
		});

		When('the engine finishes the stopped search', () => {
			engine.finish();
		});

		And('I resume the search', () => {
			engine.client.resume();
		});

		Then('the engine is searching', () => {
			expect(engine.client.search).toBe('searching');
		});

		And('the worker searches to depth {int}', (_ctx, depth: number) => {
			expect(engine.worker.sent).toContain(`go depth ${depth}`);
		});
	});

	Scenario('Analyse without a depth limit', ({ Given, When, Then }) => {
		let engine: FakeEngine;

		Given('a ready fake engine', () => {
			engine = new FakeEngine();
		});

		When(
			'I analyse the starting position with a limit of {int} lines without a depth limit',
			(_ctx, lines: number) => {
				engine.client.analyse(START_FEN, { depth: 'infinite', multipv: lines });
			}
		);

		Then('the worker searches without a depth limit', () => {
			expect(engine.worker.sent).toContain('go infinite');
		});
	});
});
