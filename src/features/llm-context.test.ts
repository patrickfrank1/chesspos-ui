import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { AnalysisLine } from '../lib/engine/client.svelte.js';
import {
	buildPositionContext,
	formatMoveHistory,
	formatPositionContext,
	type EngineContext,
	type PositionContext
} from '../lib/llm/context.js';
import { defaultMotifSchema } from '../lib/motifs/index.js';

const feature = await loadFeature('./llm-context.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const BLACK_TO_MOVE_FEN = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 5';

describeFeature(feature, ({ Scenario }) => {
	let context: PositionContext;
	let formatted = '';

	Scenario('Describe a position without engine output', ({ Given, When, Then, And }) => {
		Given('the starting position with no engine analysis', () => {
			context = buildPositionContext({
				fen: START_FEN,
				rootFen: START_FEN,
				moves: [],
				engine: null
			});
		});

		When('the position context is built', () => {
			formatted = formatPositionContext(context);
		});

		Then('the context has the starting FEN', () => {
			expect(context.fen).toBe(START_FEN);
			expect(context.turn).toBe('w');
		});

		And('the formatted context says no engine analysis was available', () => {
			expect(formatted).toContain('No engine analysis was available');
		});

		And('the formatted context contains the key motif facts', () => {
			expect(formatted).toContain('Key motif facts:');
			expect(formatted).toContain('Material: White 39, Black 39');
		});

		And('the formatted context contains structured motif features', () => {
			expect(formatted).toContain('Structured motif features');
			expect(formatted).toContain('MAT-01 material_total');
		});
	});

	Scenario('Instruct the coach to translate motif citations', ({ Given, When, Then }) => {
		Given('the starting position with no engine analysis', () => {
			context = buildPositionContext({
				fen: START_FEN,
				rootFen: START_FEN,
				moves: [],
				engine: null
			});
		});

		When('the position context is formatted', () => {
			formatted = formatPositionContext(context);
		});

		Then('the formatted context says not to cite motif ids or raw feature values', () => {
			expect(formatted).toContain('Do not cite motif IDs, feature names, or raw feature values');
		});
	});

	Scenario('Include the engine evaluation', ({ Given, When, Then, And }) => {
		Given('the starting position with an engine line', () => {
			const line: AnalysisLine = {
				multipv: 1,
				depth: 20,
				score: { kind: 'cp', value: 34 },
				pv: ['e2e4', 'e7e5'],
				seldepth: 24,
				nodes: 120_000,
				nps: 600_000
			};
			const engine: EngineContext = {
				name: 'Stockfish 17',
				status: 'idle',
				lines: [line],
				raw: [
					'> position fen ' + START_FEN,
					'< info depth 20 score cp 34 pv e2e4 e7e5',
					'< bestmove e2e4'
				]
			};
			context = buildPositionContext({
				fen: START_FEN,
				rootFen: START_FEN,
				moves: [],
				engine
			});
		});

		When('the position context is formatted', () => {
			formatted = formatPositionContext(context);
		});

		Then('the formatted context includes the engine name', () => {
			expect(formatted).toContain('Stockfish 17');
		});

		And('the formatted context includes the score {string}', (_ctx, score: string) => {
			expect(formatted).toContain(score);
		});

		And('the formatted context includes the line {string}', (_ctx, line: string) => {
			expect(formatted).toContain(line);
		});

		And('the formatted context includes the raw output {string}', (_ctx, raw: string) => {
			expect(formatted).toContain(raw);
		});
	});

	Scenario(
		"Convert a Black-to-move engine score to White's point of view",
		({ Given, When, Then, And }) => {
			Given('the Black-to-move position with an engine line score cp 34', () => {
				context = buildPositionContext({
					fen: BLACK_TO_MOVE_FEN,
					rootFen: BLACK_TO_MOVE_FEN,
					moves: [],
					engine: {
						name: 'Stockfish 17',
						status: 'idle',
						lines: [
							{
								multipv: 1,
								depth: 20,
								score: { kind: 'cp', value: 34 },
								pv: ['e2e4', 'e7e5']
							}
						],
						raw: ['< info depth 20 score cp 34 pv e2e4 e7e5', '< bestmove e2e4']
					}
				});
			});

			When('the position context is formatted', () => {
				formatted = formatPositionContext(context);
			});

			Then('the formatted context includes the score {string}', (_ctx, score: string) => {
				expect(formatted).toContain(score);
			});

			And('the formatted context includes the raw output {string}', (_ctx, raw: string) => {
				expect(formatted).toContain(raw);
			});

			And("the formatted context says scores are from White's point of view", () => {
				expect(formatted).toContain("White's point of view");
				expect(formatted).toContain('+ favors White, - favors Black');
			});
		}
	);

	Scenario('Format a move history from White', ({ Given, When, Then }) => {
		let rootFen = '';

		Given('the root FEN with White to move and move number 1', () => {
			rootFen = START_FEN;
		});

		When('the move history is formatted from {string}', (_ctx, moves: string) => {
			formatted = formatMoveHistory(rootFen, moves.split(' '));
		});

		Then('the move history reads {string}', (_ctx, expected: string) => {
			expect(formatted).toBe(expected);
		});
	});

	Scenario('Format a move history from Black', ({ Given, When, Then }) => {
		let rootFen = '';

		Given('the root FEN with Black to move and move number 5', () => {
			rootFen = BLACK_TO_MOVE_FEN;
		});

		When('the move history is formatted from {string}', (_ctx, moves: string) => {
			formatted = formatMoveHistory(rootFen, moves.split(' '));
		});

		Then('the move history reads {string}', (_ctx, expected: string) => {
			expect(formatted).toBe(expected);
		});
	});

	Scenario('Include earlier positions for follow-ups', ({ Given, When, Then }) => {
		Given('the starting position with an earlier position in the chat', () => {
			context = buildPositionContext({
				fen: START_FEN,
				rootFen: START_FEN,
				moves: [],
				engine: null,
				history: [
					{
						fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1',
						moveHistory: '1. e4'
					}
				]
			});
		});

		When('the position context is formatted', () => {
			formatted = formatPositionContext(context);
		});

		Then('the formatted context lists the earlier FEN', () => {
			expect(formatted).toContain('Previously discussed positions');
			expect(formatted).toContain('4k3/8/8/8/8/8/8/3QK3 w - - 0 1');
		});
	});

	Scenario('Describe every motif feature', ({ Given, When, Then, And }) => {
		Given('the starting position with no engine analysis', () => {
			context = buildPositionContext({
				fen: START_FEN,
				rootFen: START_FEN,
				moves: [],
				engine: null
			});
		});

		When('the position context is formatted', () => {
			formatted = formatPositionContext(context);
		});

		Then('the formatted context lists every motif feature', () => {
			for (const motif of defaultMotifSchema().motifs) {
				expect(formatted, `missing ${motif.id} ${motif.name}`).toContain(
					`${motif.id} ${motif.name}`
				);
			}
		});

		And(
			'the formatted context describes {string} as {string}',
			(_ctx, id: string, text: string) => {
				const line = formatted.split('\n').find((entry) => entry.startsWith(`${id} `));
				expect(line, `no row for ${id}`).toBeDefined();
				expect(line).toContain(text);
			}
		);

		And('the formatted context includes the zero value for {string}', (_ctx, id: string) => {
			const line = formatted.split('\n').find((entry) => entry.startsWith(`${id} `));
			expect(line, `no row for ${id}`).toBeDefined();
			expect(line).toContain('White=0');
			expect(line).toContain('Black=0');
		});

		And(
			'the formatted context labels the components of {string} as {string}',
			(_ctx, id: string, labels: string) => {
				const line = formatted.split('\n').find((entry) => entry.startsWith(`${id} `));
				expect(line, `no row for ${id}`).toBeDefined();
				expect(line).toContain(`[${labels}]`);
			}
		);
	});
});
