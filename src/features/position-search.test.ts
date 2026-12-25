import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { Chess } from 'chess.js';
import type { EngineService } from '../lib/engine/engine-service.svelte.js';
import { DEFAULT_SETTINGS } from '../lib/engine/settings.js';
import { ExplanationChat } from '../lib/llm/chat.svelte.js';
import { ChessToolExecutor } from '../lib/llm/tool-executor.svelte.js';
import { CoachConversation } from '../lib/state/coach-conversation.svelte.js';
import { SearchStore, type PositionSearchService } from '../lib/state/search-store.svelte.js';

const feature = await loadFeature('./position-search.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const MATCH_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';

function afterSan(fen: string, san: string): string {
	const chess = new Chess(fen);
	chess.move(san);
	return chess.fen();
}

interface SearchHarness {
	conversation: CoachConversation;
	executor: ChessToolExecutor;
	searchStore: SearchStore;
	searched: { fen: string; limit?: number }[];
}

function makeHarness(searchService: PositionSearchService | null): SearchHarness {
	const conversation = new CoachConversation(new ExplanationChat(() => Promise.resolve(null)));
	const searchStore = new SearchStore();
	const searched: { fen: string; limit?: number }[] = [];
	const service = searchService;
	const fakeEngine = {
		analyse: () => Promise.reject(new Error('Engine not expected in search tests.'))
	} as unknown as EngineService;
	const executor = new ChessToolExecutor({
		getEngine: () => fakeEngine,
		getAnalysisSettings: () => ({ ...DEFAULT_SETTINGS }),
		getConversation: () => conversation,
		getCurrentFen: () => START_FEN,
		getPhysicalFens: () => [START_FEN],
		getBoardId: () => 'board-1',
		getSearchService: () => service,
		searchStore
	});
	return { conversation, executor, searchStore, searched };
}

describeFeature(feature, ({ Scenario }) => {
	let harness: SearchHarness;
	let second: SearchHarness;
	let error: unknown;
	let result: unknown;
	let matchService: PositionSearchService;
	let searchedCalls: { fen: string; limit?: number }[];
	let virtualBoardId = '';

	const makeSearchService = (): PositionSearchService => ({
		search: (fen, options) => {
			searchedCalls.push({
				fen,
				...(options?.limit !== undefined ? { limit: options.limit } : {})
			});
			return Promise.resolve([{ fen: MATCH_FEN, score: 0.9 }]);
		}
	});

	Scenario('Scope search records to a board and position', ({ Given, When, Then, But, And }) => {
		let store: SearchStore;

		Given('a search store', () => {
			store = new SearchStore();
		});

		When(
			'I record a physical search for {string} on board {string}',
			(_ctx, fen: string, boardId: string) => {
				store.recordPhysical(boardId, fen, {}, [{ fen: MATCH_FEN, score: 1 }]);
			}
		);

		Then(
			'board {string} has a search record for {string}',
			(_ctx, boardId: string, fen: string) => {
				expect(store.getPhysical(boardId, fen)?.matches).toHaveLength(1);
			}
		);

		But(
			'board {string} has no search record for {string}',
			(_ctx, boardId: string, fen: string) => {
				expect(store.getPhysical(boardId, fen)).toBeNull();
			}
		);

		And(
			'board {string} has no search record for {string}',
			(_ctx, boardId: string, fen: string) => {
				expect(store.getPhysical(boardId, fen)).toBeNull();
			}
		);
	});

	Scenario('Record a physical search from the search tool', ({ Given, When, Then, And }) => {
		Given('a coach conversation with a search tool executor', () => {
			searchedCalls = [];
			matchService = makeSearchService();
			harness = makeHarness(matchService);
		});

		And('a search service returning matches for the starting position', () => {
			expect(harness.searchStore).toBeDefined();
		});

		When(
			'the search tool searches the physical position for {int} results',
			async (_ctx, limit: number) => {
				result = await harness.executor.execute('search_position', {
					fen: START_FEN,
					limit
				});
			}
		);

		Then(
			'the search service was asked for {string} with limit {int}',
			(_ctx, fen: string, limit: number) => {
				expect(searchedCalls).toEqual([{ fen, limit }]);
			}
		);

		And('the tool result lists {int} match', (_ctx, count: number) => {
			expect(result as string).toContain(MATCH_FEN);
			expect(result as string).toContain('1 match');
			expect(count).toBe(1);
		});

		And(
			'the physical search store has {int} record for the starting position',
			(_ctx, count: number) => {
				expect(harness.searchStore.getPhysical('board-1', START_FEN)?.matches).toHaveLength(count);
			}
		);
	});

	Scenario('Record a virtual board search in the conversation', ({ Given, When, Then, And }) => {
		Given('a coach conversation with a search tool executor', () => {
			searchedCalls = [];
			matchService = makeSearchService();
			harness = makeHarness(matchService);
		});

		And('a search service returning matches for a virtual position', () => {
			expect(harness.searchStore).toBeDefined();
		});

		And('a virtual board at the position after {string}', (_ctx, move: string) => {
			const board = harness.conversation.createVirtualBoard({
				fen: afterSan(START_FEN, move),
				parent: { kind: 'physical', boardId: 'board-1', fen: START_FEN }
			});
			virtualBoardId = board.id;
		});

		When('the search tool searches the virtual board', async () => {
			result = await harness.executor.execute('search_position', {
				boardId: virtualBoardId
			});
		});

		Then('the search service was asked for the virtual board position', () => {
			expect(searchedCalls[0]?.fen).toBe(afterSan(START_FEN, 'e4'));
			expect(result as string).toContain(MATCH_FEN);
		});

		And('the virtual board has {int} search record', (_ctx, count: number) => {
			expect(harness.conversation.getVirtualBoard(virtualBoardId)?.searches).toHaveLength(count);
		});

		And('the physical search store has no record', () => {
			expect(harness.searchStore.getPhysical('board-1', afterSan(START_FEN, 'e4'))).toBeNull();
		});
	});

	Scenario(
		"Reject a search on another conversation's virtual board",
		({ Given, When, Then, And }) => {
			Given('two coach conversations each with a search tool executor', () => {
				searchedCalls = [];
				harness = makeHarness(makeSearchService());
				second = makeHarness(makeSearchService());
			});

			And('the first conversation has a virtual board', () => {
				const board = harness.conversation.createVirtualBoard({
					fen: afterSan(START_FEN, 'e4'),
					parent: { kind: 'physical', boardId: 'board-1', fen: START_FEN }
				});
				virtualBoardId = board.id;
			});

			When('the second search executor searches the first virtual board', async () => {
				try {
					await second.executor.execute('search_position', { boardId: virtualBoardId });
				} catch (caught) {
					error = caught;
				}
			});

			Then('the search request is rejected as unknown', () => {
				expect(error).toBeInstanceOf(Error);
				expect((error as Error).message).toMatch(/unknown virtual board/i);
			});
		}
	);

	Scenario('Report an unavailable search service', ({ Given, When, Then }) => {
		Given('a coach conversation with a search tool executor without a search service', () => {
			harness = makeHarness(null);
		});

		When('the search tool searches the physical position', async () => {
			try {
				await harness.executor.execute('search_position', { fen: START_FEN });
			} catch (caught) {
				error = caught;
			}
		});

		Then('the search request fails as not available yet', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/not available yet/i);
		});
	});
});
