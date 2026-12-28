import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { Chess } from 'chess.js';
import type { EngineService } from '../lib/engine/engine-service.svelte.js';
import { DEFAULT_SETTINGS } from '../lib/engine/settings.js';
import { ExplanationChat } from '../lib/llm/chat.svelte.js';
import { ChessToolExecutor } from '../lib/llm/tool-executor.svelte.js';
import type { PositionSearchRequest, PositionSearchResponse } from '../lib/search/types.js';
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

function searchResponse(
	fen = START_FEN,
	overrides: Partial<PositionSearchResponse> = {}
): PositionSearchResponse {
	return {
		dataset: { snapshot_version: 'snap-1', schema_version: 1 },
		query: { fen, position_hash: '0123456789abcdef', steering: [] },
		group_by: 'game',
		count: 1,
		candidate_count: 12,
		reranked: true,
		results: [
			{
				rank: 1,
				best_position: {
					game_id: 'fedcba9876543210',
					ply: 12,
					fen: MATCH_FEN,
					position_hash: 'fedcba9876543210',
					n_pieces: 32,
					white_elo: 2700,
					black_elo: 2650,
					year: 2024,
					utc_date: '2024-05-06',
					result: '1-0',
					split: 'test'
				},
				game: {
					game_id: 'fedcba9876543210',
					white: 'Carlsen, Magnus',
					black: 'Nepomniachtchi, Ian',
					white_elo: 2700,
					black_elo: 2650,
					result: '1-0',
					utc_date: '2024-05-06',
					year: 2024,
					event: 'Test Event',
					site: 'Test Site',
					round: '1',
					eco: 'C65',
					eco_id: 1,
					n_plies: 40,
					split: 'test',
					source_id: 1
				},
				match_count: 2,
				scores: { semantic: 0.9, motif: 0.5, piece: 0.4, final: 0.97 },
				explanations: { matched_motifs: ['TAC-14'], motif_scores: { 'TAC-14': 0.8 } }
			}
		],
		next_cursor: 'cursor-2',
		timing_ms: { total: 37.4 },
		...overrides
	};
}

function defaultRequest(fen = START_FEN): PositionSearchRequest {
	return {
		query: { fen },
		limit: 20,
		candidate_limit: 500,
		group_by: 'position',
		hybrid: {
			motif_strength: 0,
			motif_weights: {},
			piece_strength: 0,
			square_weights: [],
			piece_type_weights: {}
		},
		steering: [],
		ann: { nprobes: 20, refine_factor: null, exact: false },
		filters: { position: {}, game: {} }
	};
}

interface SearchHarness {
	conversation: CoachConversation;
	executor: ChessToolExecutor;
	searchStore: SearchStore;
}

function makeHarness(
	searchService: PositionSearchService | null,
	searchTimeoutMs?: number
): SearchHarness {
	const conversation = new CoachConversation(new ExplanationChat(() => Promise.resolve(null)));
	const searchStore = new SearchStore();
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
		searchStore,
		...(searchTimeoutMs !== undefined ? { searchTimeoutMs } : {})
	});
	return { conversation, executor, searchStore };
}

describeFeature(feature, ({ Scenario }) => {
	let harness: SearchHarness;
	let second: SearchHarness;
	let error: unknown;
	let result: unknown;
	let searched: PositionSearchRequest[];
	let response: PositionSearchResponse;
	let virtualBoardId = '';
	let hangingAborted = false;
	let runningSearch: Promise<unknown> | null = null;
	let searchService: PositionSearchService;

	function makeSearchService(currentResponse: PositionSearchResponse): PositionSearchService {
		return {
			search: (request) => {
				searched.push(request);
				return Promise.resolve(currentResponse);
			}
		};
	}

	Scenario('Scope search records to a board and position', ({ Given, When, Then, But, And }) => {
		let store: SearchStore;
		let request: PositionSearchRequest;

		Given('a search store', () => {
			store = new SearchStore();
			request = defaultRequest('fen-a');
		});

		When(
			'I record a physical search for {string} on board {string}',
			(_ctx, fen: string, boardId: string) => {
				store.recordPhysical(
					boardId,
					fen,
					{ ...request, query: { fen } },
					searchResponse(fen),
					'search-tab'
				);
			}
		);

		Then(
			'board {string} has a search record for {string}',
			(_ctx, boardId: string, fen: string) => {
				expect(store.getPhysical(boardId, fen)?.response.results).toHaveLength(1);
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

	Scenario('Record a full physical search from the search tool', ({ Given, When, Then, And }) => {
		Given('a coach conversation with a full search tool executor', () => {
			searched = [];
			response = searchResponse();
			harness = makeHarness(makeSearchService(response));
		});

		And('a search service returning game matches for the starting position', () => {
			expect(harness.searchStore).toBeDefined();
		});

		When('the search tool searches the physical position with a full request', async () => {
			result = await harness.executor.execute('search_position', {
				fen: START_FEN,
				limit: 5,
				candidate_limit: 800,
				group_by: 'game',
				hybrid: {
					motif_strength: 2,
					motif_weights: { 'TAC-14': 0.25 },
					piece_strength: 1.5,
					square_weights: [],
					piece_type_weights: { white_knight: 2 }
				},
				steering: [{ key: 'board:TAC-14', strength: -1 }],
				ann: { nprobes: 30, refine_factor: 2, exact: false },
				filters: { position: { min_elo: 2400 }, game: { player: 'Carlsen' } }
			});
		});

		Then('the search service was asked for the full request', () => {
			expect(searched).toHaveLength(1);
			expect(searched[0]).toMatchObject({
				query: { fen: START_FEN },
				limit: 5,
				candidate_limit: 800,
				group_by: 'game',
				hybrid: {
					motif_strength: 2,
					motif_weights: { 'TAC-14': 0.25 },
					piece_strength: 1.5,
					piece_type_weights: { white_knight: 2 }
				},
				steering: [{ key: 'board:TAC-14', strength: -1 }],
				ann: { nprobes: 30, refine_factor: 2, exact: false },
				filters: { position: { min_elo: 2400 }, game: { player: 'Carlsen' } }
			});
		});

		And('the tool result lists the ranked game match with its scores and motifs', () => {
			const text = result as string;
			expect(text).toContain(MATCH_FEN);
			expect(text).toContain('Carlsen, Magnus');
			expect(text).toContain('final 0.970');
			expect(text).toContain('TAC-14');
			expect(text).toContain('2 matches');
			expect(text).toContain('cursor-2');
		});

		And(
			'the physical search store has {int} coach record for the starting position',
			(_ctx, count: number) => {
				const record = harness.searchStore.getPhysical('board-1', START_FEN);
				expect(record?.source).toBe('coach');
				expect(record?.response.results).toHaveLength(count);
				expect(record?.request.limit).toBe(5);
			}
		);
	});

	Scenario(
		'Use backend defaults for omitted coach search parameters',
		({ Given, When, Then, And }) => {
			Given('a coach conversation with a full search tool executor', () => {
				searched = [];
				response = searchResponse(START_FEN, { group_by: 'position' });
				harness = makeHarness(makeSearchService(response));
			});

			And('a search service returning game matches for the starting position', () => {
				expect(harness.searchStore).toBeDefined();
			});

			When('the search tool searches the physical position with only a limit', async () => {
				result = await harness.executor.execute('search_position', { fen: START_FEN, limit: 5 });
			});

			Then(
				'the search service was asked for backend defaults with limit {int}',
				(_ctx, limit: number) => {
					const expected = { ...defaultRequest(), limit };
					expect(searched).toEqual([expected]);
					expect(result as string).toContain('1 result');
				}
			);
		}
	);

	Scenario('Record a virtual board search in the conversation', ({ Given, When, Then, And }) => {
		Given('a coach conversation with a full search tool executor', () => {
			searched = [];
			const virtualFen = afterSan(START_FEN, 'e4');
			response = searchResponse(virtualFen, { group_by: 'position' });
			harness = makeHarness(makeSearchService(response));
		});

		And('a search service returning game matches for the virtual position', () => {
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
				boardId: virtualBoardId,
				group_by: 'position'
			});
		});

		Then('the search service was asked for the virtual board position', () => {
			expect(searched[0]?.query.fen).toBe(afterSan(START_FEN, 'e4'));
			expect(result as string).toContain(MATCH_FEN);
		});

		And('the virtual board has {int} search record', (_ctx, count: number) => {
			const record = harness.conversation.getVirtualBoard(virtualBoardId)?.searches[0];
			expect(record?.response.results).toHaveLength(count);
			expect(record?.request.group_by).toBe('position');
		});

		And('the physical search store has no record', () => {
			expect(harness.searchStore.getPhysical('board-1', afterSan(START_FEN, 'e4'))).toBeNull();
		});
	});

	Scenario(
		"Reject a search on another conversation's virtual board",
		({ Given, When, Then, And }) => {
			Given('two coach conversations each with a full search tool executor', () => {
				searched = [];
				response = searchResponse();
				harness = makeHarness(makeSearchService(response));
				second = makeHarness(makeSearchService(response));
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

	Scenario('Time out a coach search that never completes', ({ Given, When, Then, And }) => {
		Given('a coach conversation with a hanging search service and a 10 ms search timeout', () => {
			hangingAborted = false;
			error = undefined;
			searchService = {
				search: (_request, signal) =>
					new Promise((_resolve, reject) => {
						signal?.addEventListener('abort', () => {
							hangingAborted = true;
							reject(new DOMException('Aborted', 'AbortError'));
						});
					})
			};
			harness = makeHarness(searchService, 10);
		});

		When('the search tool searches the physical position with a timeout', async () => {
			try {
				await harness.executor.execute('search_position', { fen: START_FEN });
			} catch (caught) {
				error = caught;
			}
		});

		Then('the search request fails as timed out', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/timed out/i);
		});

		And('the search request was aborted', () => {
			expect(hangingAborted).toBe(true);
		});

		And('the physical search store has no record for the starting position', () => {
			expect(harness.searchStore.getPhysical('board-1', START_FEN)).toBeNull();
		});
	});

	Scenario('Stop an in-flight coach search', ({ Given, When, Then }) => {
		Given('a coach conversation with a hanging search service', () => {
			hangingAborted = false;
			searchService = {
				search: (_request, signal) =>
					new Promise((_resolve, reject) => {
						signal?.addEventListener('abort', () => {
							hangingAborted = true;
							reject(new DOMException('Aborted', 'AbortError'));
						});
					})
			};
			harness = makeHarness(searchService);
		});

		When('I start the search tool and stop the executor', async () => {
			runningSearch = harness.executor
				.execute('search_position', { fen: START_FEN })
				.catch((caught: unknown) => caught);
			await Promise.resolve();
			harness.executor.stop();
			await runningSearch;
		});

		Then('the search request is aborted', () => {
			expect(hangingAborted).toBe(true);
		});
	});

	Scenario('Reject an exact coach search', ({ Given, When, Then, And }) => {
		Given('a coach conversation with a full search tool executor', () => {
			searched = [];
			error = undefined;
			response = searchResponse();
			harness = makeHarness(makeSearchService(response));
		});

		And('a search service returning game matches for the starting position', () => {
			expect(harness.searchStore).toBeDefined();
		});

		When('the search tool requests an exact search', async () => {
			try {
				await harness.executor.execute('search_position', {
					fen: START_FEN,
					ann: { exact: true }
				});
			} catch (caught) {
				error = caught;
			}
		});

		Then('the search request is rejected as too expensive', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/exact/i);
			expect((error as Error).message).toMatch(/scans|too expensive/i);
		});

		And('the search service was not called', () => {
			expect(searched).toHaveLength(0);
		});
	});

	Scenario('Report an unavailable search service', ({ Given, When, Then }) => {
		Given('a coach conversation with a full search tool executor without a search service', () => {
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

	Scenario('Find steering vectors for the coach', ({ Given, When, Then, And }) => {
		Given('a coach conversation with a search catalogue service', () => {
			searched = [];
			const service: PositionSearchService = {
				search: (request) => {
					searched.push(request);
					return Promise.resolve(searchResponse());
				},
				listAllSteeringVectors: () =>
					Promise.resolve([
						{
							vector_id: 'theme:fork',
							code: 'theme:fork',
							kind: 'lichess_theme',
							name: 'Fork',
							description: 'A fork theme',
							family: 'tactics',
							representation: 'single_position'
						},
						{
							vector_id: 'board:PAW-07',
							code: 'board:PAW-07',
							kind: 'board_motif',
							name: 'Passed pawn',
							description: 'Passed pawn motif',
							family: 'PAW',
							representation: 'position'
						}
					])
			};
			harness = makeHarness(service);
		});

		When('the coach searches the steering catalogue for {string}', async (_ctx, query: string) => {
			result = await harness.executor.execute('find_steering_vectors', { query, limit: 5 });
		});

		Then('the catalogue result lists the fork steering vector', () => {
			expect(result as string).toContain('theme:fork');
			expect(result as string).toContain('Fork');
		});

		And('the catalogue result hides unrelated steering vectors', () => {
			expect(result as string).not.toContain('board:PAW-07');
		});
	});
});
