import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { AnalysisLine } from '../lib/engine/client.svelte.js';
import { DEFAULT_LC0_NETWORK } from '../lib/engine/lc0.js';
import { DEFAULT_SETTINGS } from '../lib/engine/settings.js';
import type { AnalysisRequest } from '../lib/llm/analysis-cache.js';
import type { EngineContext } from '../lib/llm/context.js';
import { AnalysisStore } from '../lib/state/analysis-store.svelte.js';

const feature = await loadFeature('./analysis-store.feature');

const request = (): AnalysisRequest => ({
	engine: DEFAULT_SETTINGS.engine,
	network: DEFAULT_LC0_NETWORK,
	depth: DEFAULT_SETTINGS.depth,
	multipv: DEFAULT_SETTINGS.multipv,
	hash: DEFAULT_SETTINGS.hash,
	threads: DEFAULT_SETTINGS.threads
});

const line = (pv = ['e2e4']): AnalysisLine => ({
	multipv: 1,
	depth: 12,
	score: { kind: 'cp', value: 20 },
	pv
});

const snapshot = (pv = ['e2e4']): EngineContext => ({
	name: 'Stockfish 19',
	status: 'idle',
	lines: [line(pv)],
	raw: []
});

describeFeature(feature, ({ Scenario }) => {
	let store: AnalysisStore;

	Scenario('Keep a bounded result cache', ({ Given, When, Then, But }) => {
		Given('an analysis store with room for {int} results', (_ctx, limit: number) => {
			store = new AnalysisStore(limit);
		});

		When(
			'I cache analyses for {string}, {string} and {string}',
			(_ctx, first: string, second: string, third: string) => {
				store.set(first, request(), snapshot(['e2e4']));
				store.set(second, request(), snapshot(['d2d4']));
				store.set(third, request(), snapshot(['c2c4']));
			}
		);

		Then('the analysis for {string} has been evicted', (_ctx, fen: string) => {
			expect(store.get(fen, request())).toBeNull();
		});

		But(
			'the analyses for {string} and {string} are cached',
			(_ctx, first: string, second: string) => {
				expect(store.get(first, request())?.lines[0].pv).toEqual(['d2d4']);
				expect(store.get(second, request())?.lines[0].pv).toEqual(['c2c4']);
			}
		);
	});

	Scenario('Default to room for 50 results', ({ Given, Then }) => {
		Given('a default analysis store', () => {
			store = new AnalysisStore();
		});

		Then('the store is sized for {int} positions', (_ctx, limit: number) => {
			expect(store.limit).toBe(limit);
		});
	});

	Scenario('Record a coach analysis on the physical board', ({ Given, When, Then, And }) => {
		Given('a default analysis store', () => {
			store = new AnalysisStore();
		});

		When(
			'I record a cached analysis for {string} on board {string} from the coach',
			(_ctx, fen: string, boardId: string) => {
				store.recordPhysical(boardId, fen, request(), snapshot(['e2e4']), 'coach');
			}
		);

		Then(
			'board {string} has a physical analysis record for {string}',
			(_ctx, boardId: string, fen: string) => {
				const record = store.getPhysical(boardId, fen, request());
				expect(record?.boardId).toBe(boardId);
				expect(record?.fen).toBe(fen);
			}
		);

		And('the record source is {string}', (_ctx, source: string) => {
			expect(store.getPhysical('board-1', 'fen-board', request())?.source).toBe(source);
		});

		And('the record has {int} engine line', (_ctx, count: number) => {
			const record = store.getPhysical('board-1', 'fen-board', request());
			expect(record?.snapshot.lines).toHaveLength(count);
		});
	});
});
