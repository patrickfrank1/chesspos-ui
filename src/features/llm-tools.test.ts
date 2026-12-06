import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { EngineClient } from '../lib/engine/client.svelte.js';
import { DEFAULT_LLM_SETTINGS } from '../lib/llm/settings.js';
import { ChessToolExecutor } from '../lib/llm/tool-executor.svelte.js';

const feature = await loadFeature('./llm-tools.feature');

const FEN = '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';

describeFeature(feature, ({ Scenario }) => {
	let executor: ChessToolExecutor;
	let result: unknown;
	let error: unknown;

	const makeExecutor = (client: EngineClient | null = null) =>
		new ChessToolExecutor({
			getClient: () => client,
			getSettings: () => DEFAULT_LLM_SETTINGS,
			getKnownFens: () => [FEN]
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

	Scenario('Render a board from a FEN', ({ Given, When, Then, And }) => {
		Given('a chess tool executor', () => {
			executor = makeExecutor();
		});

		When('the board tool is called for {string}', async (_ctx, fen: string) => {
			result = await executor.execute('render_board', { fen });
		});

		Then('the tool result contains a board', () => {
			expect(result).toBeTypeOf('object');
			expect((result as { html?: string }).html).toContain('mini-board');
		});

		And('the board contains the square {string}', (_ctx, square: string) => {
			expect((result as { html?: string }).html).toContain(`data-square="${square}"`);
		});
	});

	Scenario('Reuse the current engine analysis', ({ Given, When, Then, And }) => {
		Given('a chess tool executor with a current analysis', () => {
			const client = {
				fen: FEN,
				lines: [
					{
						multipv: 1,
						depth: 20,
						score: { kind: 'cp', value: 34 },
						pv: ['e2e4', 'e7e5'],
						seldepth: 24
					}
				],
				raw: ['< info depth 20 score cp 34 pv e2e4 e7e5', '< bestmove e2e4'],
				name: 'Stockfish 19',
				engine: { name: 'Stockfish 19' },
				search: 'idle'
			} as unknown as EngineClient;
			executor = makeExecutor(client);
		});

		When('the analysis tool is called for the current FEN', async () => {
			result = await executor.execute('analyse_position', { fen: FEN });
		});

		Then('the tool result contains {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});

		And('the analysis summary includes {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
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
