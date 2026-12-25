import { SvelteMap } from 'svelte/reactivity';
import type { EngineContext } from '../llm/context.js';
import {
	AnalysisCache,
	type AnalysisRequest,
	type AnalysisResultCache
} from '../llm/analysis-cache.js';

export type AnalysisSource = 'analysis-tab' | 'coach';

export interface AnalysisRecord {
	boardId: string;
	fen: string;
	request: AnalysisRequest;
	snapshot: EngineContext;
	source: AnalysisSource;
	updatedAt: number;
}

export const DEFAULT_ANALYSIS_CACHE_LIMIT = 50;

/** Shared result cache plus board-scoped records of completed physical analyses. */
export class AnalysisStore implements AnalysisResultCache {
	readonly limit: number;
	private readonly results: AnalysisCache;
	private readonly records = new SvelteMap<string, AnalysisRecord>();

	constructor(limit = DEFAULT_ANALYSIS_CACHE_LIMIT) {
		this.limit = limit;
		this.results = new AnalysisCache(limit);
	}

	get(fen: string, request: AnalysisRequest): EngineContext | null {
		return this.results.get(fen, request);
	}

	set(fen: string, request: AnalysisRequest, snapshot: EngineContext): void {
		this.results.set(fen, request, snapshot);
	}

	recordPhysical(
		boardId: string,
		fen: string,
		request: AnalysisRequest,
		snapshot: EngineContext,
		source: AnalysisSource
	): void {
		this.results.set(fen, request, snapshot);
		this.records.set(recordKey(boardId, fen, request), {
			boardId,
			fen,
			request,
			snapshot,
			source,
			updatedAt: Date.now()
		});
	}

	getPhysical(boardId: string, fen: string, request: AnalysisRequest): AnalysisRecord | null {
		return this.records.get(recordKey(boardId, fen, request)) ?? null;
	}

	clear(): void {
		this.results.clear();
		this.records.clear();
	}
}

function recordKey(boardId: string, fen: string, request: AnalysisRequest): string {
	return [
		boardId,
		request.engine,
		request.network,
		fen,
		request.depth,
		request.multipv,
		request.hash,
		request.threads
	].join('|');
}
