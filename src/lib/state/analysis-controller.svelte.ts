import type { EngineClient } from '../engine/client.svelte.js';
import type { AnalysisSettings } from '../engine/settings.js';
import type { AnalysisCache } from '../llm/analysis-cache.js';
import type { PhysicalBoard } from './physical-board.svelte.js';
import { analysisRequestFor, searchSettingsFor } from './board-analysis.js';

export interface AnalysisControllerOptions {
	getClient: () => EngineClient | null;
	getBoard: () => PhysicalBoard;
	getRightTab: () => string;
	getSettings: () => AnalysisSettings;
	cache: AnalysisCache;
}

/**
 * Drives the shared engine client for the active physical board. The Analysis
 * tab owns a live search using the configured Analysis settings; the coach can
 * ensure that same configured analysis exists without changing its settings.
 * Setup mode pauses the engine instead of analysing the draft position.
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
		const client = this.options.getClient();
		if (!client || client.status !== 'ready') return;

		const board = this.options.getBoard();
		const rightTab = this.options.getRightTab();
		const settings = this.options.getSettings();

		if (board.mode !== 'play') {
			this.wasAnalysing = false;
			if (client.search === 'searching') client.pause();
			return;
		}

		if (rightTab === 'explanations') {
			this.wasAnalysing = false;
			if (settings.infinite && client.search === 'searching') client.pause();
			return;
		}

		if (rightTab !== 'analysis') {
			this.wasAnalysing = false;
			if (client.search === 'searching') client.pause();
			return;
		}

		if (!this.wasAnalysing) {
			this.wasAnalysing = true;
			if (client.search === 'paused') client.resume();
		}

		const key = this.searchKey(client, board.fen, settings);
		if (
			!this.applied ||
			this.applied.client !== client ||
			this.applied.fen !== board.fen ||
			this.applied.key !== key
		) {
			this.applied = { client, fen: board.fen, key };
			client.analyse(board.fen, searchSettingsFor(settings));
		}
	}

	/**
	 * The coach asks for an analysis if none exists yet; it reads/awaits an
	 * existing or running one through the shared snapshot instead.
	 */
	ensureAnalysis(): void {
		const client = this.options.getClient();
		if (!client || client.status !== 'ready') return;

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

		const key = this.searchKey(client, board.fen, settings);
		if (this.ensuredKey === key) return;
		this.ensuredKey = key;
		this.applied = { client, fen: board.fen, key };
		client.analyse(board.fen, searchSettingsFor(settings));
	}

	noteLlmAnalysis(): void {
		this.applied = null;
		this.ensuredKey = '';
	}

	private searchKey(client: EngineClient, fen: string, settings: AnalysisSettings): string {
		return [
			client.engine.id,
			client.network,
			fen,
			settings.infinite ? 'infinite' : settings.depth,
			settings.multipv,
			settings.hash,
			settings.threads
		].join('|');
	}
}
