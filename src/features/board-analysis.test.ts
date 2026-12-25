import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { EngineClient, SearchSettings } from '../lib/engine/client.svelte.js';
import { DEFAULT_LC0_NETWORK } from '../lib/engine/lc0.js';
import { DEFAULT_SETTINGS, type AnalysisSettings } from '../lib/engine/settings.js';
import { AnalysisCache, type AnalysisRequest } from '../lib/llm/analysis-cache.js';
import type { EngineContext } from '../lib/llm/context.js';
import {
	activePreviewFor,
	analysisRequestFor,
	engineContextFor
} from '../lib/state/board-analysis.js';
import { AnalysisController } from '../lib/state/analysis-controller.svelte.js';
import { PhysicalBoard } from '../lib/state/physical-board.svelte.js';

const feature = await loadFeature('./board-analysis.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface FakeEngine {
	client: EngineClient;
	calls: {
		analyse: { fen: string; settings: SearchSettings }[];
		pause: number;
		resume: number;
	};
}

function makeEngine(options: { searching?: boolean } = {}): FakeEngine {
	const calls: FakeEngine['calls'] = { analyse: [], pause: 0, resume: 0 };
	const client = {
		status: 'ready',
		name: 'Stockfish 19',
		error: '',
		search: options.searching ? 'searching' : 'idle',
		lines: [],
		raw: [],
		fen: '',
		network: DEFAULT_LC0_NETWORK,
		engine: { id: 'lite', name: 'Stockfish 19', kind: 'stockfish' },
		analyse(fen: string, settings: SearchSettings) {
			calls.analyse.push({ fen, settings });
			client.fen = fen;
			client.lines = [];
			client.search = 'searching';
		},
		pause() {
			calls.pause += 1;
			client.search = 'paused';
		},
		resume() {
			calls.resume += 1;
			client.search = 'searching';
		},
		dispose() {}
	} as unknown as EngineClient;

	return { client, calls };
}

function oneLine(pv = ['e2e4', 'e7e5']): EngineContext['lines'] {
	return [
		{
			multipv: 1,
			depth: 20,
			score: { kind: 'cp', value: 34 },
			pv
		}
	];
}

describeFeature(feature, ({ Scenario }) => {
	let settings: AnalysisSettings;
	let engine: FakeEngine;
	let board: PhysicalBoard;
	let request: AnalysisRequest;
	let controller: AnalysisController;
	let cache: AnalysisCache;
	let snapshot: EngineContext | null;

	Scenario('Build the engine request from the analysis settings', ({ Given, When, Then, And }) => {
		Given(
			'analysis settings with depth {int} and {int} lines',
			(_ctx, depth: number, lines: number) => {
				settings = { ...DEFAULT_SETTINGS, depth, multipv: lines };
			}
		);

		And('a ready engine for Stockfish lite', () => {
			engine = makeEngine();
		});

		When('the board analysis request is built', () => {
			request = analysisRequestFor(engine.client, settings);
		});

		Then(
			'the request has engine {string}, depth {int} and {int} lines',
			(_ctx, engineId: string, depth: number, lines: number) => {
				expect(request.engine).toBe(engineId);
				expect(request.depth).toBe(depth);
				expect(request.multipv).toBe(lines);
			}
		);
	});

	Scenario(
		'Analyse the focused position with the configured settings',
		({ Given, When, Then, And }) => {
			Given('a workspace board in play mode at the starting position', () => {
				board = new PhysicalBoard({
					id: 'board-1',
					title: 'Board 1',
					source: { kind: 'start' }
				});
			});

			And(
				'analysis settings with depth {int} and {int} lines',
				(_ctx, depth: number, lines: number) => {
					settings = { ...DEFAULT_SETTINGS, depth, multipv: lines };
				}
			);

			And('a ready engine for Stockfish lite', () => {
				engine = makeEngine();
			});

			When('the analysis controller synchronizes for the {string} tab', (_ctx, tab: string) => {
				controller = new AnalysisController({
					getEngine: () => ({
						getClient: () => engine.client,
						startLive: (fen, request) => engine.client.analyse(fen, request),
						stopLive: () => engine.client.pause(),
						pause: () => engine.client.pause(),
						resume: () => engine.client.resume()
					}),
					getBoard: () => board,
					getRightTab: () => tab,
					getSettings: () => settings,
					cache: new AnalysisCache()
				});
				controller.sync();
			});

			Then(
				'the engine analysed the starting position at depth {int} with {int} lines',
				(_ctx, depth: number, lines: number) => {
					expect(engine.calls.analyse).toHaveLength(1);
					expect(engine.calls.analyse[0].fen).toBe(START_FEN);
					expect(engine.calls.analyse[0].settings.depth).toBe(depth);
					expect(engine.calls.analyse[0].settings.multipv).toBe(lines);
				}
			);
		}
	);

	Scenario(
		'Pause analysis in setup mode instead of analysing the draft',
		({ Given, When, Then, And }) => {
			Given('a workspace board in setup mode', () => {
				board = new PhysicalBoard({
					id: 'board-1',
					title: 'Board 1',
					source: { kind: 'start' }
				});
				board.enterSetup();
			});

			And(
				'analysis settings with depth {int} and {int} lines',
				(_ctx, depth: number, lines: number) => {
					settings = { ...DEFAULT_SETTINGS, depth, multipv: lines };
				}
			);

			And('a ready engine for Stockfish lite searching', () => {
				engine = makeEngine({ searching: true });
			});

			When('the analysis controller synchronizes for the {string} tab', (_ctx, tab: string) => {
				controller = new AnalysisController({
					getEngine: () => ({
						getClient: () => engine.client,
						startLive: (fen, request) => engine.client.analyse(fen, request),
						stopLive: () => engine.client.pause(),
						pause: () => engine.client.pause(),
						resume: () => engine.client.resume()
					}),
					getBoard: () => board,
					getRightTab: () => tab,
					getSettings: () => settings,
					cache: new AnalysisCache()
				});
				controller.sync();
			});

			Then('the engine is paused', () => {
				expect(engine.calls.pause).toBe(1);
			});

			And('the engine was not asked to analyse anything', () => {
				expect(engine.calls.analyse).toHaveLength(0);
			});
		}
	);

	Scenario('Only show a preview in the Analysis tab', ({ Given, When, Then }) => {
		Given('a board in play mode with a PV preview', () => {
			board = new PhysicalBoard({
				id: 'board-1',
				title: 'Board 1',
				source: { kind: 'start' }
			});
			board.preview = { base: START_FEN, multipv: 1, moves: ['e2e4'] };
		});

		When('I resolve the active preview for the {string} tab', (_ctx, tab: string) => {
			expect(activePreviewFor(board, tab, oneLine())).toBeNull();
		});

		Then('there is no active preview', () => {
			expect(activePreviewFor(board, 'explanations', oneLine())).toBeNull();
		});

		When('I resolve the active preview in the {string} tab', (_ctx, tab: string) => {
			expect(activePreviewFor(board, tab, oneLine())).not.toBeNull();
		});

		Then('the active preview is shown', () => {
			expect(activePreviewFor(board, 'analysis', oneLine())?.moves).toEqual(['e2e4']);
		});

		When(
			'I resolve the active preview for the {string} tab with different engine lines',
			(_ctx, tab: string) => {
				expect(activePreviewFor(board, tab, oneLine(['d2d4']))).toBeNull();
			}
		);

		Then('the preview is unavailable', () => {
			expect(activePreviewFor(board, 'analysis', oneLine(['d2d4']))).toBeNull();
		});
	});

	Scenario('Read a live engine analysis for the board position', ({ Given, When, Then, And }) => {
		Given(
			'analysis settings with depth {int} and {int} lines',
			(_ctx, depth: number, lines: number) => {
				settings = { ...DEFAULT_SETTINGS, depth, multipv: lines };
			}
		);

		And('a ready engine showing {int} line for {string}', (_ctx, _count: number, fen: string) => {
			engine = makeEngine();
			Object.assign(engine.client, { fen, lines: oneLine(), search: 'idle' });
		});

		When('the board analysis is read for {string}', (_ctx, fen: string) => {
			cache = new AnalysisCache();
			request = analysisRequestFor(engine.client, settings);
			snapshot = engineContextFor(fen, engine.client, request, cache);
		});

		Then('the snapshot contains the live engine line', () => {
			expect(snapshot?.lines[0].pv).toEqual(['e2e4', 'e7e5']);
		});
	});

	Scenario('Fall back to the cached analysis', ({ Given, When, Then, And }) => {
		Given(
			'analysis settings with depth {int} and {int} lines',
			(_ctx, depth: number, lines: number) => {
				settings = { ...DEFAULT_SETTINGS, depth, multipv: lines };
			}
		);

		And('a ready engine showing {int} line for {string}', (_ctx, _count: number, fen: string) => {
			engine = makeEngine();
			Object.assign(engine.client, { fen, lines: oneLine(), search: 'idle' });
		});

		And('a cached analysis for {string}', (_ctx, fen: string) => {
			cache = new AnalysisCache();
			request = analysisRequestFor(engine.client, settings);
			cache.set(fen, request, {
				name: 'Stockfish 19',
				status: 'idle',
				lines: oneLine(['d2d4', 'd7d5']),
				raw: []
			});
		});

		When('the board analysis is read for {string}', (_ctx, fen: string) => {
			snapshot = engineContextFor(fen, engine.client, request, cache);
		});

		Then('the snapshot contains the cached engine line', () => {
			expect(snapshot?.lines[0].pv).toEqual(['d2d4', 'd7d5']);
		});
	});
});
