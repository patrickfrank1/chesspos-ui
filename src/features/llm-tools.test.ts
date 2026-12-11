import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { EngineClient } from '../lib/engine/client.svelte.js';
import { DEFAULT_LC0_NETWORK } from '../lib/engine/lc0.js';
import { AnalysisCache } from '../lib/llm/analysis-cache.js';
import type { EngineContext } from '../lib/llm/context.js';
import { DEFAULT_LLM_SETTINGS } from '../lib/llm/settings.js';
import { ChessToolExecutor } from '../lib/llm/tool-executor.svelte.js';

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

	const makeExecutor = (client: EngineClient | null = null, cache?: AnalysisCache) =>
		new ChessToolExecutor({
			getClient: () => client,
			getSettings: () => DEFAULT_LLM_SETTINGS,
			getKnownFens: () => [CURRENT_FEN, BOARD_FEN],
			getCurrentFen: () => CURRENT_FEN,
			cache
		});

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
			const client = {
				fen: BOARD_FEN,
				lines: snapshot().lines,
				raw: snapshot().raw,
				name: 'Stockfish 19',
				engine: { name: 'Stockfish 19' },
				search: 'idle'
			} as unknown as EngineClient;
			executor = makeExecutor(client);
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
			const cache = new AnalysisCache();
			cache.set(
				BOARD_FEN,
				{
					engine: 'lite',
					network: DEFAULT_LC0_NETWORK,
					...DEFAULT_LLM_SETTINGS.engine
				},
				snapshot()
			);
			executor = makeExecutor(null, cache);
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
