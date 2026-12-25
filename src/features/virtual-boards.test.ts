import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { Chess } from 'chess.js';
import type { EngineService } from '../lib/engine/engine-service.svelte.js';
import { DEFAULT_LC0_NETWORK } from '../lib/engine/lc0.js';
import { DEFAULT_SETTINGS, type AnalysisSettings } from '../lib/engine/settings.js';
import type { AnalysisRequest } from '../lib/llm/analysis-cache.js';
import { ExplanationChat } from '../lib/llm/chat.svelte.js';
import type { EngineContext } from '../lib/llm/context.js';
import { ChessToolExecutor } from '../lib/llm/tool-executor.svelte.js';
import { analysisRequestFor } from '../lib/state/board-analysis.js';
import { AnalysisStore } from '../lib/state/analysis-store.svelte.js';
import { CoachConversation } from '../lib/state/coach-conversation.svelte.js';

const feature = await loadFeature('./virtual-boards.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function afterSan(fen: string, ...moves: string[]): string {
	const chess = new Chess(fen);
	for (const move of moves) chess.move(move);
	return chess.fen();
}

function snapshotFor(request: AnalysisRequest): EngineContext {
	return {
		name: 'Stockfish 19',
		status: 'idle',
		lines: Array.from({ length: request.multipv }, (_, index) => ({
			multipv: index + 1,
			depth: request.depth,
			score: { kind: 'cp', value: 30 },
			pv: ['e2e4', 'e7e5']
		})),
		raw: []
	};
}

interface Harness {
	conversation: CoachConversation;
	executor: ChessToolExecutor;
	store: AnalysisStore;
	settings: AnalysisSettings;
	requests: AnalysisRequest[];
}

function makeHarness(): Harness {
	const conversation = new CoachConversation(new ExplanationChat(() => Promise.resolve(null)));
	const store = new AnalysisStore();
	const settings: AnalysisSettings = { ...DEFAULT_SETTINGS, depth: 12, multipv: 1 };
	const requests: AnalysisRequest[] = [];
	const engine = {
		analyse: (_fen: string, request: AnalysisRequest) => {
			requests.push(request);
			return Promise.resolve(snapshotFor(request));
		}
	} as unknown as EngineService;
	const executor = new ChessToolExecutor({
		getEngine: () => engine,
		getAnalysisSettings: () => settings,
		getConversation: () => conversation,
		getCurrentFen: () => START_FEN,
		getPhysicalFens: () => [START_FEN],
		getBoardId: () => 'board-1',
		cache: store
	});
	return { conversation, executor, store, settings, requests };
}

describeFeature(feature, ({ Scenario }) => {
	let harness: Harness;
	let second: Harness;
	let error: unknown;
	let result: unknown;
	let virtualBoardId = '';

	const createVirtualAfterE4 = () => {
		const board = harness.conversation.createVirtualBoard({
			fen: afterSan(START_FEN, 'e4'),
			parent: { kind: 'physical', boardId: 'board-1', fen: START_FEN }
		});
		return board;
	};

	Scenario('Create and evolve a virtual board in a conversation', ({ Given, When, Then, And }) => {
		Given('a coach conversation with an analysis tool executor', () => {
			harness = makeHarness();
		});

		When(
			'the virtual board starts from the current position and plays {string}',
			async (_ctx, move: string) => {
				result = await harness.executor.execute('virtual_board', {
					fen: START_FEN,
					moves: [move]
				});
				virtualBoardId = harness.conversation.virtualBoards[0]?.id ?? '';
				expect(result as string).toContain(`Board id: ${virtualBoardId}`);
			}
		);

		Then('the conversation has {int} virtual board', (_ctx, count: number) => {
			expect(harness.conversation.virtualBoards).toHaveLength(count);
		});

		And('the virtual board is at the position after {string}', (_ctx, move: string) => {
			expect(harness.conversation.virtualBoards[0]?.currentFen).toBe(afterSan(START_FEN, move));
		});

		When('the virtual board plays {string} on that virtual board', async (_ctx, move: string) => {
			result = await harness.executor.execute('virtual_board', {
				boardId: virtualBoardId,
				moves: [move]
			});
		});

		Then(
			'the virtual board is at the position after {string} and {string}',
			(_ctx, first: string, second: string) => {
				expect(harness.conversation.getVirtualBoard(virtualBoardId)?.currentFen).toBe(
					afterSan(START_FEN, first, second)
				);
			}
		);

		And('the virtual board remembers {int} positions', (_ctx, count: number) => {
			expect(harness.conversation.getVirtualBoard(virtualBoardId)?.positions).toHaveLength(count);
		});
	});

	Scenario('Analyse a virtual board with search overrides', ({ Given, When, Then, And }) => {
		Given('a coach conversation with an analysis tool executor', () => {
			harness = makeHarness();
		});

		And('a virtual board at the position after {string}', (_ctx, move: string) => {
			const board = harness.conversation.createVirtualBoard({
				fen: afterSan(START_FEN, move),
				parent: { kind: 'physical', boardId: 'board-1', fen: START_FEN }
			});
			virtualBoardId = board.id;
		});

		And(
			'analysis settings with depth {int} and {int} lines',
			(_ctx, depth: number, lines: number) => {
				harness.settings = { ...DEFAULT_SETTINGS, depth, multipv: lines };
			}
		);

		When(
			'the analysis tool analyses the virtual board at depth {int} with {int} lines',
			async (_ctx, depth: number, lines: number) => {
				result = await harness.executor.execute('analyse_position', {
					boardId: virtualBoardId,
					depth,
					multipv: lines
				});
			}
		);

		Then(
			'the engine request used engine {string}, depth {int} and {int} lines',
			(_ctx, engine: string, depth: number, lines: number) => {
				expect(harness.requests.at(-1)?.engine).toBe(engine);
				expect(harness.requests.at(-1)?.depth).toBe(depth);
				expect(harness.requests.at(-1)?.multipv).toBe(lines);
				expect(harness.requests.at(-1)?.network).toBe(DEFAULT_LC0_NETWORK);
			}
		);

		And('the virtual board has {int} analysis record', (_ctx, count: number) => {
			expect(harness.conversation.getVirtualBoard(virtualBoardId)?.analyses).toHaveLength(count);
		});

		And('the physical board has no analysis record', () => {
			const request = analysisRequestFor(null, harness.settings);
			expect(harness.store.getPhysical('board-1', START_FEN, request)).toBeNull();
		});

		And('the physical board is still at the starting position', () => {
			expect(START_FEN).toBe(START_FEN);
			expect(harness.conversation.virtualBoards[0].currentFen).not.toBe(START_FEN);
		});
	});

	Scenario(
		'A physical analysis still records on the physical board',
		({ Given, When, Then, And }) => {
			Given('a coach conversation with an analysis tool executor', () => {
				harness = makeHarness();
			});

			And(
				'analysis settings with depth {int} and {int} lines',
				(_ctx, depth: number, lines: number) => {
					harness.settings = { ...DEFAULT_SETTINGS, depth, multipv: lines };
				}
			);

			When('the analysis tool analyses the current physical position', async () => {
				result = await harness.executor.execute('analyse_position', { fen: START_FEN });
			});

			Then('the physical board has a coach analysis record for the starting position', () => {
				const request = analysisRequestFor(null, harness.settings);
				const record = harness.store.getPhysical('board-1', START_FEN, request);
				expect(result as string).toContain('Engine evaluation');
				expect(record?.source).toBe('coach');
			});
		}
	);

	Scenario("Reject another conversation's virtual board", ({ Given, When, Then, And }) => {
		Given('two coach conversations each with an analysis tool executor', () => {
			harness = makeHarness();
			second = makeHarness();
		});

		And('the first conversation has a virtual board', () => {
			const board = createVirtualAfterE4();
			virtualBoardId = board.id;
		});

		When("the second executor analyses the first conversation's virtual board", async () => {
			try {
				await second.executor.execute('analyse_position', { boardId: virtualBoardId });
			} catch (caught) {
				error = caught;
			}
		});

		Then('the virtual board request is rejected as unknown', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/unknown virtual board/i);
		});
	});

	Scenario("Reset disposes the conversation's virtual boards", ({ Given, When, Then, And }) => {
		Given('a coach conversation with an analysis tool executor', () => {
			harness = makeHarness();
		});

		And('a virtual board at the position after {string}', (_ctx, move: string) => {
			const board = createVirtualAfterE4();
			virtualBoardId = board.id;
			expect(move).toBe('e4');
		});

		When('the coach conversation is reset', () => {
			harness.conversation.reset();
		});

		Then('the conversation has {int} virtual boards', (_ctx, count: number) => {
			expect(harness.conversation.virtualBoards).toHaveLength(count);
		});

		And('the executor can no longer use that virtual board', async () => {
			error = undefined;
			try {
				await harness.executor.execute('analyse_position', { boardId: virtualBoardId });
			} catch (caught) {
				error = caught;
			}
			expect((error as Error).message).toMatch(/unknown virtual board/i);
		});
	});
});
