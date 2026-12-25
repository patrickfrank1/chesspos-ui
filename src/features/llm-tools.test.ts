import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { DEFAULT_LC0_NETWORK } from '../lib/engine/lc0.js';
import { DEFAULT_SETTINGS, type AnalysisSettings } from '../lib/engine/settings.js';
import type { AnalysisRequest } from '../lib/llm/analysis-cache.js';
import type { EngineContext } from '../lib/llm/context.js';
import { analysisRequestFor } from '../lib/state/board-analysis.js';
import { AnalysisStore } from '../lib/state/analysis-store.svelte.js';
import { CoachConversation } from '../lib/state/coach-conversation.svelte.js';
import { ExplanationChat } from '../lib/llm/chat.svelte.js';
import { ChessToolExecutor } from '../lib/llm/tool-executor.svelte.js';
import type { EngineService } from '../lib/engine/engine-service.svelte.js';

const feature = await loadFeature('./llm-tools.feature');

const BOARD_FEN = '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';
const CURRENT_FEN = '7k/8/8/8/8/8/8/7K w - - 0 1';

function snapshot(): EngineContext {
	return {
		name: 'Stockfish 19',
		status: 'idle',
		lines: [
			{
				multipv: 1,
				depth: 20,
				score: { kind: 'cp', value: 34 },
				pv: ['e2e4', 'e7e5'],
				seldepth: 24
			}
		],
		raw: ['< info depth 20 score cp 34 pv e2e4 e7e5', '< bestmove e2e4']
	};
}

describeFeature(feature, ({ Scenario }) => {
	let executor: ChessToolExecutor;
	let result: unknown;
	let error: unknown;

	let requests: AnalysisRequest[] = [];
	let settings: AnalysisSettings = { ...DEFAULT_SETTINGS };
	let engineCalled = false;
	let currentFen = CURRENT_FEN;
	let boardId = 'board-1';
	let physicalFens = [CURRENT_FEN, BOARD_FEN];
	let conversation: CoachConversation;

	const fakeEngine = (result: EngineContext = snapshot()) =>
		({
			analyse: (_fen: string, request: AnalysisRequest) => {
				engineCalled = true;
				requests.push(request);
				return Promise.resolve(result);
			}
		}) as unknown as EngineService;

	const makeExecutor = (
		options: {
			result?: EngineContext;
			store?: AnalysisStore;
			settings?: AnalysisSettings;
			onSettingsRequest?: (request: {
				reason: string;
				requested: { depth?: number; multipv?: number; hash?: number; threads?: number };
			}) => void;
		} = {}
	) => {
		requests = [];
		engineCalled = false;
		settings = options.settings ?? { ...DEFAULT_SETTINGS };
		conversation = new CoachConversation(new ExplanationChat(() => Promise.resolve(null)));
		return new ChessToolExecutor({
			getEngine: () => fakeEngine(options.result ?? snapshot()),
			getAnalysisSettings: () => settings,
			getKnownFens: () => [CURRENT_FEN, BOARD_FEN],
			getCurrentFen: () => currentFen,
			getPhysicalFens: () => physicalFens,
			getBoardId: () => boardId,
			getConversation: () => conversation,
			onSettingsRequest: options.onSettingsRequest,
			cache: options.store
		});
	};

	Scenario('Summarise motifs for a FEN', ({ Given, When, Then, And }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
		});

		When('the motifs tool is called for {string}', async (_ctx, fen: string) => {
			result = await executor.execute('get_motifs', { fen });
		});

		Then('the tool result contains {string}', (_ctx, text: string) => {
			expect(typeof result).toBe('string');
			expect(result as string).toContain(text);
		});

		And('the motif summary includes {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});
	});

	Scenario('Render a key board from a FEN', ({ Given, When, Then, And }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
		});

		When('the board tool is called for {string}', async (_ctx, fen: string) => {
			result = await executor.execute('render_board', {
				fen,
				highlights: ['d1'],
				arrows: [{ from: 'd1', to: 'd8' }]
			});
		});

		Then('the tool result describes a rendered board', () => {
			expect(result).toBeTypeOf('object');
			expect((result as { rendered?: boolean }).rendered).toBe(true);
		});

		And('the board keeps the FEN {string}', (_ctx, fen: string) => {
			expect((result as { fen?: string }).fen).toBe(fen);
		});

		And('the board highlights {string}', (_ctx, square: string) => {
			expect((result as { highlights?: string[] }).highlights).toContain(square);
		});

		And('the board has an arrow from {string} to {string}', (_ctx, from: string, to: string) => {
			expect((result as { arrows?: { from: string; to: string }[] }).arrows).toContainEqual({
				from,
				to
			});
		});
	});

	Scenario('Reject the current position', ({ Given, When, Then }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
			error = undefined;
		});

		When('the board tool is called for the current position', async () => {
			try {
				result = await executor.execute('render_board', { fen: CURRENT_FEN });
			} catch (caught) {
				error = caught;
			}
		});

		Then('the board is rejected as already visible', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toContain('already');
		});
	});

	Scenario('Reuse the current engine analysis', ({ Given, When, Then, And }) => {
		Given('a chess tool executor with a current analysis', () => {
			executor = makeExecutor();
		});

		When('the analysis tool is called for the current FEN', async () => {
			result = await executor.execute('analyse_position', { fen: BOARD_FEN });
		});

		Then('the tool result contains {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});

		And('the analysis summary includes {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});
	});

	Scenario('Reuse a cached analysis for a follow-up', ({ Given, When, Then, And }) => {
		Given('a chess tool executor with a cached analysis', () => {
			const cache = new AnalysisStore();
			cache.set(
				BOARD_FEN,
				{
					engine: 'lite',
					network: DEFAULT_LC0_NETWORK,
					depth: 12,
					multipv: 1,
					hash: 64,
					threads: 1
				},
				snapshot()
			);
			executor = makeExecutor({ store: cache });
		});

		When('the analysis tool is called for the cached FEN', async () => {
			result = await executor.execute('analyse_position', { fen: BOARD_FEN });
		});

		Then('the tool result contains {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});

		And('the analysis summary includes {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});

		And('the engine was not called', () => {
			expect(engineCalled).toBe(false);
		});
	});

	Scenario(
		'Use the configured analysis settings for a tool request',
		({ Given, When, Then, And }) => {
			Given(
				'a chess tool executor with analysis settings depth {int} and {int} lines',
				(_ctx, depth: number, lines: number) => {
					executor = makeExecutor({
						settings: { ...DEFAULT_SETTINGS, depth, multipv: lines }
					});
				}
			);

			When(
				'the analysis tool is called for {string} with engine overrides',
				async (_ctx, fen: string) => {
					result = await executor.execute('analyse_position', {
						fen,
						engine: 'full',
						depth: 24,
						multipv: 5
					});
				}
			);

			Then('the tool result contains {string}', (_ctx, text: string) => {
				expect(result as string).toContain(text);
			});

			And(
				'the engine request used engine {string}, depth {int} and {int} lines',
				(_ctx, engine: string, depth: number, lines: number) => {
					expect(requests).toHaveLength(1);
					expect(requests[0].engine).toBe(engine);
					expect(requests[0].depth).toBe(depth);
					expect(requests[0].multipv).toBe(lines);
				}
			);
		}
	);

	Scenario('Record a coach analysis on the physical board', ({ Given, When, Then, And }) => {
		let store: AnalysisStore;

		Given(
			'a chess tool executor for board {string} with the current position {string}',
			(_ctx, id: string, fen: string) => {
				store = new AnalysisStore();
				boardId = id;
				currentFen = fen;
				physicalFens = [fen];
				executor = makeExecutor({ store });
			}
		);

		When('the analysis tool is called for {string}', async (_ctx, fen: string) => {
			result = await executor.execute('analyse_position', { fen });
		});

		Then('the tool result contains {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});

		And(
			'board {string} has a coach analysis record for {string}',
			(_ctx, id: string, fen: string) => {
				const request = analysisRequestFor(null, settings);
				const record = store.getPhysical(id, fen, request);
				expect(record?.source).toBe('coach');
			}
		);
	});

	Scenario('Request a change to the Analysis settings', ({ Given, When, Then, And }) => {
		let captured: {
			reason: string;
			requested: { depth?: number; multipv?: number; hash?: number; threads?: number };
		} | null = null;

		Given('a chess tool executor with a settings request listener', () => {
			executor = makeExecutor({
				onSettingsRequest: (request) => {
					captured = request;
				}
			});
		});

		When(
			'the settings request tool asks for {int} lines because {string}',
			async (_ctx, lines: number, reason: string) => {
				result = await executor.execute('request_analysis_settings', {
					reason,
					multipv: lines
				});
			}
		);

		Then('the tool result contains {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});

		And('the captured settings request asks for {int} lines', (_ctx, lines: number) => {
			expect(captured?.requested.multipv).toBe(lines);
			expect(captured?.reason).toBe('I need more candidate moves');
		});
	});

	Scenario('Build a hypothetical position with moves', ({ Given, When, Then, And }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
			error = undefined;
		});

		When(
			'the virtual board plays {string} from {string}',
			async (_ctx, moves: string, fen: string) => {
				try {
					result = await executor.execute('virtual_board', {
						fen,
						moves: moves.split(' ')
					});
				} catch (caught) {
					error = caught;
				}
			}
		);

		Then('the virtual board FEN is {string}', (_ctx, fen: string) => {
			expect(error).toBeUndefined();
			expect(result as string).toContain(`FEN: ${fen}`);
		});

		And('the virtual board lists the legal move {string}', (_ctx, move: string) => {
			expect(result as string).toContain(move);
		});
	});

	Scenario('Place and remove pieces on the virtual board', ({ Given, When, Then, And }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
			error = undefined;
		});

		When(
			'the virtual board starts from {string} and places {string} on {string}',
			async (_ctx, fen: string, piece: string, square: string) => {
				try {
					result = await executor.execute('virtual_board', {
						fen,
						pieces: [{ square, piece }]
					});
				} catch (caught) {
					error = caught;
				}
			}
		);

		Then('the virtual board FEN is {string}', (_ctx, fen: string) => {
			expect(error).toBeUndefined();
			expect(result as string).toContain(`FEN: ${fen}`);
		});

		And('the virtual board lists the legal move {string}', (_ctx, move: string) => {
			expect(result as string).toContain(move);
		});
	});

	Scenario('Build a position on an empty virtual board', ({ Given, When, Then }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
			error = undefined;
		});

		When(
			'the virtual board starts empty and places a white king on {string}, a black king on {string} and a white queen on {string}',
			async (_ctx, whiteKing: string, blackKing: string, whiteQueen: string) => {
				try {
					result = await executor.execute('virtual_board', {
						clear: true,
						pieces: [
							{ square: whiteKing, piece: 'K' },
							{ square: blackKing, piece: 'k' },
							{ square: whiteQueen, piece: 'Q' }
						]
					});
				} catch (caught) {
					error = caught;
				}
			}
		);

		Then('the virtual board FEN is {string}', (_ctx, fen: string) => {
			expect(error).toBeUndefined();
			expect(result as string).toContain(`FEN: ${fen}`);
		});
	});

	Scenario('Reject an illegal virtual board move', ({ Given, When, Then }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
			error = undefined;
		});

		When(
			'the virtual board plays {string} from {string}',
			async (_ctx, moves: string, fen: string) => {
				try {
					result = await executor.execute('virtual_board', {
						fen,
						moves: moves.split(' ')
					});
				} catch (caught) {
					error = caught;
				}
			}
		);

		Then('the virtual board call fails and lists the legal moves', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/illegal move/i);
			expect((error as Error).message).toMatch(/legal moves/i);
		});
	});

	Scenario('Reject an invalid FEN', ({ Given, When, Then }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
			error = undefined;
		});

		When('the motifs tool is called for {string}', async (_ctx, fen: string) => {
			try {
				result = await executor.execute('get_motifs', { fen });
			} catch (caught) {
				error = caught;
			}
		});

		Then('the tool call fails', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/invalid fen/i);
		});
	});

	Scenario('Reject a board for an unknown FEN', ({ Given, When, Then }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
			error = undefined;
		});

		When('the board tool is called for {string}', async (_ctx, fen: string) => {
			try {
				result = await executor.execute('render_board', { fen });
			} catch (caught) {
				error = caught;
			}
		});

		Then('the board is rejected as unknown', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toContain('only accepts');
		});
	});
});
