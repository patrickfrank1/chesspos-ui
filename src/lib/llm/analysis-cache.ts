import { untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import type { EngineId } from '../engine/engines.js';
import type { Lc0NetworkId } from '../engine/lc0.js';
import type { EngineContext } from './context.js';

export interface AnalysisRequest {
	engine: EngineId;
	network: Lc0NetworkId;
	depth: number;
	multipv: number;
	hash: number;
	threads: number;
}

/** Stable key for one FEN and one set of engine settings. */
export function analysisCacheKey(fen: string, request: AnalysisRequest): string {
	return [
		request.engine,
		request.network,
		fen,
		request.depth,
		request.multipv,
		request.hash,
		request.threads
	].join('|');
}

export interface AnalysisResultCache {
	get(fen: string, request: AnalysisRequest): EngineContext | null;
	set(fen: string, request: AnalysisRequest, snapshot: EngineContext): void;
}

/**
 * Keeps completed analyses so follow-up questions about the same position and
 * settings reuse the previous result instead of starting the engine again. The
 * live engine remains the source of truth while it is searching; this cache is
 * only for finished snapshots.
 */
export class AnalysisCache implements AnalysisResultCache {
	private readonly entries = new SvelteMap<string, EngineContext>();
	private readonly limit: number;

	constructor(limit = 24) {
		this.limit = limit;
	}

	get(fen: string, request: AnalysisRequest): EngineContext | null {
		return this.entries.get(analysisCacheKey(fen, request)) ?? null;
	}

	set(fen: string, request: AnalysisRequest, snapshot: EngineContext): void {
		const key = analysisCacheKey(fen, request);
		// Writing from an effect must not make the effect depend on the cache.
		untrack(() => {
			this.entries.delete(key);
			this.entries.set(key, snapshot);
			while (this.entries.size > this.limit) {
				const oldest = this.entries.keys().next().value;
				if (oldest === undefined) break;
				this.entries.delete(oldest);
			}
		});
	}

	clear(): void {
		this.entries.clear();
	}
}
