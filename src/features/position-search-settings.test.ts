import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { extractMotifRecord } from '../lib/motifs/index.js';
import { activeMotifIds } from '../lib/search/active-motifs.js';
import {
	buildSearchRequest,
	DEFAULT_SEARCH_SETTINGS,
	loadSearchSettings,
	normalizeSearchSettings,
	type PositionSearchSettings
} from '../lib/search/settings.js';

const feature = await loadFeature('./position-search-settings.feature');

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describeFeature(feature, ({ Scenario }) => {
	let settings: PositionSearchSettings;
	let request: ReturnType<typeof buildSearchRequest>;
	let loaded: PositionSearchSettings;
	let fen = START_FEN;

	Scenario('Default simple search settings', ({ Given, When, Then, And }) => {
		Given('default position search settings', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS };
			fen = START_FEN;
		});

		When('I build a search request for the starting position', () => {
			request = buildSearchRequest(settings, fen, activeMotifIds(fen));
		});

		Then('the request searches for {int} games', (_ctx, count: number) => {
			expect(request.limit).toBe(count);
			expect(request.query.fen).toBe(START_FEN);
		});

		And('the request groups by game', () => {
			expect(request.group_by).toBe('game');
		});

		And('the request uses hybrid reranking', () => {
			expect(request.ann.exact).toBe(false);
			expect(request.hybrid.motif_strength).toBe(1);
		});

		And('the request uses a candidate limit of {int}', (_ctx, limit: number) => {
			expect(request.candidate_limit).toBe(limit);
		});

		And('the request includes active query motifs with weight {int}', (_ctx, weight: number) => {
			const active = activeMotifIds(START_FEN);
			expect(active.length).toBeGreaterThan(0);
			for (const id of active) {
				expect(request.hybrid.motif_weights[id]).toBe(weight);
			}
		});

		And('the request uses piece strength {int}', (_ctx, strength: number) => {
			expect(request.hybrid.piece_strength).toBe(strength);
		});
	});

	Scenario('Simple exact mode disables reranking', ({ Given, When, Then, And }) => {
		Given('default position search settings in exact mode', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS, mode: 'exact' };
		});

		When('I build a search request for the starting position', () => {
			request = buildSearchRequest(settings, START_FEN, activeMotifIds(START_FEN));
		});

		Then('the request uses exact vector search', () => {
			expect(request.ann.exact).toBe(true);
		});

		And('the request has no motif reranking', () => {
			expect(request.hybrid.motif_strength).toBe(0);
			expect(request.hybrid.motif_weights).toEqual({});
		});

		And('the request has no steering', () => {
			expect(request.steering).toEqual([]);
		});
	});

	Scenario('Simple ANN mode disables exact search and reranking', ({ Given, When, Then, And }) => {
		Given('default position search settings in ann mode', () => {
			settings = { ...DEFAULT_SEARCH_SETTINGS, mode: 'ann' };
		});

		When('I build a search request for the starting position', () => {
			request = buildSearchRequest(settings, START_FEN, activeMotifIds(START_FEN));
		});

		Then('the request uses ANN retrieval', () => {
			expect(request.ann.exact).toBe(false);
		});

		And('the request has no motif reranking', () => {
			expect(request.hybrid.motif_strength).toBe(0);
		});

		And('the request has no piece reranking', () => {
			expect(request.hybrid.piece_strength).toBe(0);
		});
	});

	Scenario('Expert mode exposes every search option', ({ Given, When, Then, And }) => {
		Given('expert position search settings', () => {
			settings = {
				...DEFAULT_SEARCH_SETTINGS,
				mode: 'hybrid',
				expertMode: true,
				count: 7,
				groupBy: 'position',
				candidateLimit: 750,
				ann: { nprobes: 40, refineFactor: 3, exact: false },
				motifStrength: 2.5,
				motifWeights: { 'TAC-14': 0.25 },
				pieceStrength: 1.5,
				squareWeights: Array.from({ length: 64 }, (_, index) => index),
				pieceTypeWeights: { white_knight: 2 },
				steering: [{ key: 'board:TAC-14', strength: -1.5 }],
				filters: {
					position: { min_elo: 2400, exclude_game_id: '0123456789abcdef' },
					game: { player: 'Carlsen', name_match: 'contains', min_year: 2018 }
				}
			};
		});

		When('I build a search request for the starting position', () => {
			request = buildSearchRequest(settings, START_FEN, ['TAC-14']);
		});

		Then('the request uses the configured expert options', () => {
			expect(request.limit).toBe(7);
			expect(request.group_by).toBe('position');
			expect(request.candidate_limit).toBe(750);
			expect(request.ann).toEqual({ nprobes: 40, refine_factor: 3, exact: false });
			expect(request.hybrid.motif_strength).toBe(2.5);
			expect(request.hybrid.motif_weights['TAC-14']).toBe(0.25);
			expect(request.hybrid.piece_strength).toBe(1.5);
			expect(request.hybrid.square_weights).toEqual(
				Array.from({ length: 64 }, (_, index) => index)
			);
			expect(request.hybrid.piece_type_weights).toEqual({ white_knight: 2 });
		});

		And('the request includes the configured steering vectors', () => {
			expect(request.steering).toEqual([{ key: 'board:TAC-14', strength: -1.5 }]);
		});

		And('the request includes the configured filters', () => {
			expect(request.filters.position.min_elo).toBe(2400);
			expect(request.filters.position.exclude_game_id).toBe('0123456789abcdef');
			expect(request.filters.game.player).toBe('Carlsen');
			expect(request.filters.game.name_match).toBe('contains');
			expect(request.filters.game.min_year).toBe(2018);
		});
	});

	Scenario('Normalize persisted settings', ({ Given, When, Then, And }) => {
		Given('persisted position search settings with invalid values', () => {
			settings = normalizeSearchSettings({
				mode: 'wrong',
				count: 500,
				expertMode: true,
				groupBy: 'invalid',
				candidateLimit: 999999,
				ann: { nprobes: 0, refineFactor: -2, exact: 'yes' },
				motifStrength: -5,
				motifWeights: { 'TAC-14': -1, BAD: 100 },
				pieceStrength: 10,
				squareWeights: [1, 2],
				steering: [{ key: '', strength: 20 }],
				filters: { position: { min_elo: -3 }, game: { name_match: 'bad' } }
			});
		});

		When('the settings are loaded', () => {
			loaded = loadSearchSettings({
				getItem: () => JSON.stringify(settings)
			});
		});

		Then('the invalid values are replaced with safe defaults', () => {
			expect(loaded.mode).toBe(DEFAULT_SEARCH_SETTINGS.mode);
			expect(loaded.count).toBe(100);
			expect(loaded.groupBy).toBe('game');
			expect(loaded.candidateLimit).toBe(5000);
			expect(loaded.ann.nprobes).toBe(1);
			expect(loaded.ann.refineFactor).toBeNull();
			expect(loaded.ann.exact).toBe(false);
			expect(loaded.motifStrength).toBe(0);
			expect(loaded.pieceStrength).toBe(4);
			expect(loaded.squareWeights).toEqual([]);
			expect(loaded.steering).toEqual([]);
			expect(loaded.filters.position.min_elo).toBeUndefined();
			expect(loaded.filters.game.name_match).toBeUndefined();
		});

		And('the valid values are kept', () => {
			expect(loaded.expertMode).toBe(true);
			expect(loaded.motifWeights['TAC-14']).toBe(0);
			expect(loaded.motifWeights.BAD).toBe(4);
		});
	});

	Scenario('Active query motifs are selected automatically', ({ Given, When, Then, And }) => {
		Given('a position with active motifs', () => {
			fen = START_FEN;
			expect(extractMotifRecord(fen).motifs.length).toBeGreaterThan(0);
			settings = {
				...DEFAULT_SEARCH_SETTINGS,
				expertMode: true,
				mode: 'hybrid',
				motifWeights: { 'TAC-14': 0.25 }
			};
		});

		When('I build a hybrid search request for that position', () => {
			request = buildSearchRequest(settings, fen, activeMotifIds(fen));
		});

		Then('the request includes the active motifs with weight {int}', (_ctx, weight: number) => {
			const active = activeMotifIds(fen).filter((id) => id !== 'TAC-14');
			expect(active.length).toBeGreaterThan(0);
			for (const id of active) {
				expect(request.hybrid.motif_weights[id]).toBe(weight);
			}
		});

		And('the request includes the explicitly downweighted motif', () => {
			expect(request.hybrid.motif_weights['TAC-14']).toBe(0.25);
		});
	});
});
