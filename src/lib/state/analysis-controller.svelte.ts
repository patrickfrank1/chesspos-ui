import type { EngineClient } from '../engine/client.svelte.js';
import type { AnalysisSettings } from '../engine/settings.js';
import {
	analysisCacheKey,
	type AnalysisRequest,
	type AnalysisResultCache
} from '../llm/analysis-cache.js';
import type { PhysicalBoard } from './physical-board.svelte.js';
import { analysisRequestFor } from './board-analysis.js';

export interface AnalysisEngineDriver {
	getClient(): EngineClient | null;
	startLive(fen: string, request: AnalysisRequest): void;
	stopLive(): void;
	pause(): void;
	resume(): void;
}

export interface AnalysisControllerOptions {
	getEngine: () => AnalysisEngineDriver | null;
	getBoard: () => PhysicalBoard;
	getRightTab: () => string;
	getSettings: () => AnalysisSettings;
	cache: AnalysisResultCache;
}

/**
 * Drives the shared engine for the active physical board. The Analysis tab owns
 * a live search using the configured Analysis settings; the coach can ensure
 * that same configured analysis exists without changing its settings. Setup
 * mode pauses the engine instead of analysing the draft position.
 */
export class AnalysisController {
	private readonly options: AnalysisControllerOptions;
	private wasAnalysing = false;
	private applied: { client: EngineClient; fen: string; key: string } | null = null;
	private ensuredKey = '';

	constructor(options: AnalysisControllerOptions) {
		this.options = options;
	}

	sync(): void {
		const engine = this.options.getEngine();
		if (!engine) return;
		const client = engine.getClient();
		if (!client || client.status !== 'ready') return;

		const board = this.options.getBoard();
		const rightTab = this.options.getRightTab();
		const settings = this.options.getSettings();

		if (board.mode !== 'play') {
			this.wasAnalysing = false;
			engine.stopLive();
			return;
		}

		if (rightTab === 'explanations') {
			this.wasAnalysing = false;
			if (settings.infinite) engine.stopLive();
			return;
		}

		if (rightTab !== 'analysis') {
			this.wasAnalysing = false;
			engine.stopLive();
			return;
		}

		if (!this.wasAnalysing) {
			this.wasAnalysing = true;
			if (client.search === 'paused') engine.resume();
		}

		const request = analysisRequestFor(client, settings);
		const key = analysisCacheKey(board.fen, request);
		if (
			!this.applied ||
			this.applied.client !== client ||
			this.applied.fen !== board.fen ||
			this.applied.key !== key
		) {
			this.applied = { client, fen: board.fen, key };
			if (this.options.cache.get(board.fen, request)) {
				engine.stopLive();
				return;
			}
			engine.startLive(board.fen, request);
		}
	}

	/**
	 * The coach asks for an analysis if none exists yet; it reads/awaits an
	 * existing or running one through the shared snapshot instead.
	 */
	ensureAnalysis(): void {
		const engine = this.options.getEngine();
		const client = engine?.getClient();
		if (!engine || !client || client.status !== 'ready') return;

		const board = this.options.getBoard();
		if (board.mode !== 'play') return;

		const rightTab = this.options.getRightTab();
		if (rightTab !== 'explanations' && rightTab !== 'analysis') return;

		const settings = this.options.getSettings();
		if (client.fen === board.fen && (client.lines.length > 0 || client.search === 'searching')) {
			return;
		}

		const request = analysisRequestFor(client, settings);
		if (this.options.cache.get(board.fen, request)) return;

		const key = analysisCacheKey(board.fen, request);
		if (this.ensuredKey === key) return;
		this.ensuredKey = key;
		this.applied = { client, fen: board.fen, key };
		engine.startLive(board.fen, request);
	}

	noteLlmAnalysis(): void {
		this.applied = null;
		this.ensuredKey = '';
	}
}
