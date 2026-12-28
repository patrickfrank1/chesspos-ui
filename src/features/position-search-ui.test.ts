import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { expect, vi } from 'vitest';
vi.mock('cm-chessboard/src/Chessboard.js', () => {
	class FakeChessboard {
		constructor(container: HTMLElement) {
			const board = document.createElement('div');
			board.className = 'cm-chessboard';
			container.appendChild(board);
		}
		setPosition() {
			return Promise.resolve();
		}
		setOrientation() {
			return Promise.resolve();
		}
		isMoveInputEnabled() {
			return false;
		}
		disableMoveInput() {}
		enableMoveInput() {}
		removeMarkers() {}
		addMarker() {}
		destroy() {}
	}
	return {
		Chessboard: FakeChessboard,
		COLOR: { white: 'white', black: 'black' },
		INPUT_EVENT_TYPE: {}
	};
});

import SearchPanel from '../lib/components/SearchPanel.svelte';
import {
	buildSearchRequest,
	DEFAULT_SEARCH_SETTINGS,
	type PositionSearchSettings
} from '../lib/search/settings.js';
import type { PositionSearchRequest, PositionSearchResponse } from '../lib/search/types.js';
import { SearchStore, type PositionSearchService } from '../lib/state/search-store.svelte.js';

const feature = await loadFeature('./position-search-ui.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MOVED_FEN = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const MATCH_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';

function response(fen = START_FEN): PositionSearchResponse {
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
					ply: 14,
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
		next_cursor: null,
		timing_ms: { total: 37.4 }
	};
}

function storedRecord(store: SearchStore, source: 'search-tab' | 'coach' = 'search-tab') {
	const request: PositionSearchRequest = buildSearchRequest(DEFAULT_SEARCH_SETTINGS, START_FEN);
	store.recordPhysical('board-1', START_FEN, request, response(START_FEN), source);
}

describeFeature(feature, ({ Scenario }) => {
	let settings: PositionSearchSettings;
	let store: SearchStore;
	let service: PositionSearchService;
	let searched: PositionSearchRequest[];
	let changed: PositionSearchSettings[];
	let openedFens: string[];
	let failSearch = false;
	const steeringVectors = [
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
	];

	function makeService(): PositionSearchService {
		return {
			search: (request) => {
				searched.push(request);
				if (failSearch) return Promise.reject(new Error('The search service is down.'));
				return Promise.resolve(response(request.query.fen));
			},
			listAllSteeringVectors: () => Promise.resolve(steeringVectors)
		};
	}

	function renderPanel(
		options: { fen?: string; setupMode?: boolean; searchTimeoutMs?: number } = {}
	) {
		cleanup();
		render(SearchPanel, {
			boardId: 'board-1',
			fen: options.fen ?? START_FEN,
			setupMode: options.setupMode ?? false,
			settings,
			store,
			service,
			canOpenNewBoard: true,
			...(options.searchTimeoutMs !== undefined
				? { searchTimeoutMs: options.searchTimeoutMs }
				: {}),
			onchange: (next: PositionSearchSettings) => changed.push(next),
			onopenboard: (fen: string) => openedFens.push(fen)
		});
	}

	Scenario('Search the current physical position', ({ Given, When, Then, And }) => {
		Given('a search panel for the starting position', () => {
			searched = [];
			changed = [];
			openedFens = [];
			failSearch = false;
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			service = makeService();
			renderPanel();
		});

		And('a search service returning a game match', () => {
			expect(service).toBeDefined();
		});

		When('I start the position search', async () => {
			await fireEvent.click(screen.getByTestId('search-submit'));
			await screen.findByTestId('search-result-1');
		});

		Then('the search service receives the simple hybrid request for the current position', () => {
			expect(searched).toHaveLength(1);
			const request = searched[0];
			expect(request?.query.fen).toBe(START_FEN);
			expect(request?.limit).toBe(10);
			expect(request?.group_by).toBe('game');
			expect(request?.ann.exact).toBe(false);
			expect(request?.hybrid.motif_strength).toBe(1);
			expect(request?.hybrid.piece_strength).toBe(1);
		});

		And('the Search tab shows the result card', () => {
			expect(screen.getByText(/Carlsen, Magnus/)).toBeTruthy();
			expect(screen.getByTestId('search-status').textContent).toMatch(/1 result/i);
		});

		And('the Search tab shows the coach source marker only for coach records', () => {
			expect(screen.queryByTestId('search-source-coach')).toBeNull();
		});
	});

	Scenario('Show a coach search in the Search tab', ({ Given, When, Then, And }) => {
		Given('a search panel with a stored coach search for the starting position', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			storedRecord(store, 'coach');
			searched = [];
			changed = [];
			openedFens = [];
			service = makeService();
		});

		When('the Search tab is rendered', () => {
			renderPanel();
		});

		Then('the Search tab shows the result card', () => {
			expect(screen.getByTestId('search-result-1')).toBeTruthy();
		});

		And('the Search tab marks the result as a coach search', () => {
			expect(screen.getByTestId('search-source-coach')).toBeTruthy();
		});
	});

	Scenario('Hide search while editing setup', ({ Given, When, Then, And }) => {
		Given('a search panel in setup mode', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			service = makeService();
			searched = [];
			changed = [];
			openedFens = [];
		});

		When('the Search tab is rendered', () => {
			renderPanel({ setupMode: true });
		});

		Then('the Search tab asks the user to finish setup', () => {
			expect(screen.getByTestId('search-setup-message').textContent).toMatch(/finish setup/i);
		});

		And('the search button is disabled', () => {
			expect(screen.getByTestId<HTMLButtonElement>('search-submit').disabled).toBe(true);
		});
	});

	Scenario('Hide advanced settings until expert mode', ({ Given, When, Then, And }) => {
		Given('a search panel for the starting position', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			service = makeService();
			searched = [];
			changed = [];
			openedFens = [];
			renderPanel();
		});

		When('I open the search settings', async () => {
			await fireEvent.click(screen.getByTestId('search-settings'));
			await screen.findByTestId('search-expert-mode');
		});

		Then('the expert mode control is visible', () => {
			expect(screen.getByTestId('search-expert-mode')).toBeTruthy();
		});

		And('the candidate limit control is hidden', () => {
			expect(screen.queryByTestId('setting-candidate-limit')).toBeNull();
		});

		When('I turn on expert mode', async () => {
			await fireEvent.click(screen.getByTestId('search-expert-mode'));
			await screen.findByTestId('setting-candidate-limit');
		});

		Then('the candidate limit control is visible', () => {
			expect(screen.getByTestId('setting-candidate-limit')).toBeTruthy();
		});

		And('the motif concept picker is visible', () => {
			expect(screen.getByTestId('search-motif-search')).toBeTruthy();
		});

		And('the steering concept picker is visible', () => {
			expect(screen.getByTestId('search-steering-search')).toBeTruthy();
		});

		And('the metadata filters are visible', () => {
			expect(screen.getByTestId('search-filter-position-min-elo')).toBeTruthy();
			expect(screen.getByTestId('search-filter-game-player')).toBeTruthy();
		});
	});

	Scenario('Select motifs and steering vectors in expert mode', ({ Given, When, Then, And }) => {
		Given('a search panel for the starting position with a steering catalogue', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			service = makeService();
			searched = [];
			changed = [];
			openedFens = [];
			renderPanel();
		});

		When('I open the search settings', async () => {
			await fireEvent.click(screen.getByTestId('search-settings'));
			await screen.findByTestId('search-expert-mode');
		});

		And('I turn on expert mode', async () => {
			await fireEvent.click(screen.getByTestId('search-expert-mode'));
			await screen.findByTestId('search-motif-search');
		});

		And('I add the motif {string}', async (_ctx, id: string) => {
			await fireEvent.input(screen.getByTestId('search-motif-search'), {
				target: { value: id }
			});
			await fireEvent.click(await screen.findByTestId(`search-motif-option-${id}`));
		});

		And('I add the steering vector {string}', async (_ctx, name: string) => {
			await fireEvent.input(screen.getByTestId('search-steering-search'), {
				target: { value: name }
			});
			await waitFor(() =>
				expect(screen.getByTestId('search-steering-option-theme:fork')).toBeTruthy()
			);
			await fireEvent.click(screen.getByTestId('search-steering-option-theme:fork'));
		});

		And('I set the steering strength to {string}', async (_ctx, raw: string) => {
			await fireEvent.input(screen.getByTestId('search-steering-strength-theme:fork'), {
				target: { value: raw }
			});
		});

		And('I apply the search settings', async () => {
			await fireEvent.click(screen.getByTestId('search-settings-apply'));
		});

		Then(
			'the saved search settings include motif {string} with weight {int}',
			(_ctx, id: string, weight: number) => {
				expect(changed.length).toBeGreaterThan(0);
				const saved = changed.at(-1);
				expect(saved?.motifWeights[id]).toBe(weight);
			}
		);

		And(
			'the saved search settings include steering {string} with strength {string}',
			(_ctx, key: string, raw: string) => {
				const saved = changed.at(-1);
				expect(saved?.steering).toContainEqual({ key, strength: Number(raw) });
			}
		);
	});

	Scenario('Open a result on a new board', ({ Given, When, Then }) => {
		Given('a search panel with a stored search result for the starting position', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			storedRecord(store);
			searched = [];
			changed = [];
			openedFens = [];
			service = makeService();
			renderPanel();
		});

		When('I open the result on a new board', async () => {
			await fireEvent.click(screen.getByTestId('search-result-open-1'));
		});

		Then('a new board is requested with the matched FEN', () => {
			expect(openedFens).toEqual([MATCH_FEN]);
		});
	});

	Scenario('Report a failed search', ({ Given, When, Then, And }) => {
		Given('a search panel for the starting position', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			searched = [];
			changed = [];
			openedFens = [];
			failSearch = true;
			service = makeService();
			renderPanel();
		});

		And('a search service that fails', () => {
			expect(failSearch).toBe(true);
		});

		When('I start the position search', async () => {
			await fireEvent.click(screen.getByTestId('search-submit'));
		});

		Then('the Search tab shows the search error', async () => {
			const error = await screen.findByTestId('search-error');
			expect(error.textContent).toContain('The search service is down.');
		});
	});

	Scenario('Show search results in a responsive board grid', ({ Given, When, Then, And }) => {
		Given('a search panel with a stored search result for the starting position', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			storedRecord(store);
			searched = [];
			changed = [];
			openedFens = [];
			service = makeService();
		});

		When('the Search tab is rendered', () => {
			renderPanel();
		});

		Then('the search results use a responsive grid', () => {
			const results = screen.getByTestId('search-results');
			expect(results.className).toContain('grid');
			expect(results.className).toContain('auto-fit');
		});

		And('each result uses the shared chess board in the full card width', () => {
			const card = screen.getByTestId('search-result-1');
			expect(card.className).toContain('flex-col');
			const boardWrapper = screen.getByTestId('search-result-board');
			expect(boardWrapper.className).toContain('w-full');
			expect(boardWrapper.querySelector('.cm-chessboard')).toBeTruthy();
		});

		And('the result does not show the FEN', () => {
			expect(screen.getByTestId('search-result-1').textContent).not.toContain(MATCH_FEN);
		});

		And('the result does not list motifs', () => {
			const cardText = screen.getByTestId('search-result-1').textContent ?? '';
			expect(cardText).not.toContain('TAC-14');
			expect(cardText).not.toMatch(/motifs\s/i);
		});
	});

	Scenario('Time out a hanging position search', ({ Given, When, Then, And }) => {
		Given(
			'a search panel for the starting position with a hanging search service and a 10 ms timeout',
			() => {
				settings = { ...DEFAULT_SEARCH_SETTINGS };
				store = new SearchStore();
				searched = [];
				changed = [];
				openedFens = [];
				service = {
					search: (_request, signal) =>
						new Promise((_resolve, reject) => {
							signal?.addEventListener('abort', () => {
								reject(new DOMException('Aborted', 'AbortError'));
							});
						})
				};
				renderPanel({ searchTimeoutMs: 10 });
			}
		);

		When('I start the position search', async () => {
			await fireEvent.click(screen.getByTestId('search-submit'));
		});

		Then('the Search tab shows the search timeout error', async () => {
			const error = await screen.findByTestId('search-error');
			expect(error.textContent).toMatch(/timed out/i);
		});

		And('the search button is enabled again', () => {
			expect(screen.getByTestId<HTMLButtonElement>('search-submit').disabled).toBe(false);
		});
	});

	Scenario('Keep mode and games controls compact on one line', ({ Given, When, Then }) => {
		Given('a search panel for the starting position', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			searched = [];
			changed = [];
			openedFens = [];
			service = makeService();
		});

		When('the Search tab is rendered', () => {
			renderPanel();
		});

		Then('mode and games controls are in one inline row', () => {
			const controls = screen.getByTestId('search-controls');
			expect(controls.className).toContain('flex-nowrap');
			expect(controls.className).toContain('items-center');
			expect(controls.className).not.toContain('flex-wrap');
			expect(controls.className).not.toContain('items-end');
		});
	});

	Scenario('Do not show the query FEN in the search panel', ({ Given, When, Then }) => {
		Given('a search panel for the starting position', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			store = new SearchStore();
			searched = [];
			changed = [];
			openedFens = [];
			service = makeService();
		});

		When('the Search tab is rendered', () => {
			renderPanel();
		});

		Then('the search panel does not show the query FEN', () => {
			expect(screen.getByTestId('search-panel').textContent).not.toContain(START_FEN);
		});
	});

	Scenario('Do not show results for another position', ({ Given, When, Then, And }) => {
		Given(
			'a search panel for a moved position with a stored search for the starting position',
			() => {
				settings = { ...DEFAULT_SEARCH_SETTINGS };
				store = new SearchStore();
				storedRecord(store);
				searched = [];
				changed = [];
				openedFens = [];
				service = makeService();
			}
		);

		When('the Search tab is rendered', () => {
			renderPanel({ fen: MOVED_FEN });
		});

		Then('no result card is shown', () => {
			expect(screen.queryByTestId('search-result-1')).toBeNull();
		});

		And('the Search tab shows the empty search message', () => {
			expect(screen.getByTestId('search-empty').textContent).toMatch(/no search/i);
		});
	});
});
