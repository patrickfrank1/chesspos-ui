import type { EngineClient, SearchSettings } from '../engine/client.svelte.js';
import { isPreviewValid, type PvLine, type PreviewState } from '../engine/preview.js';
import type { AnalysisSettings } from '../engine/settings.js';
import type { AnalysisRequest, AnalysisResultCache } from '../llm/analysis-cache.js';
import type { EngineContext } from '../llm/context.js';
import type { PhysicalBoard } from './physical-board.svelte.js';

/** The engine/search request represented by the Analysis tab settings. */
export function analysisRequestFor(
	client: EngineClient | null,
	settings: AnalysisSettings
): AnalysisRequest {
	return {
		engine: client?.engine.id ?? settings.engine,
		network: client?.network ?? settings.network,
		depth: settings.infinite ? Infinity : settings.depth,
		multipv: settings.multipv,
		hash: settings.hash,
		threads: settings.threads
	};
}

export function searchSettingsFor(settings: AnalysisSettings): SearchSettings {
	return {
		depth: settings.infinite ? 'infinite' : settings.depth,
		multipv: settings.multipv,
		hash: settings.hash,
		threads: settings.threads
	};
}

/** The live engine output, but only when it belongs to this position. */
export function engineSnapshotFromClient(
	fen: string,
	client: EngineClient | null
): EngineContext | null {
	if (!client || client.fen !== fen || client.lines.length === 0) return null;

	return {
		name: client.name || client.engine.name,
		status:
			client.search === 'searching' ? 'searching' : client.search === 'paused' ? 'paused' : 'idle',
		lines: [...client.lines],
		raw: [...client.raw]
	};
}

/**
 * One analysis snapshot shared by the Analysis tab and the coach context: the
 * live engine result for this position when available, otherwise the cached
 * result for the same configured request.
 */
export function engineContextFor(
	fen: string,
	client: EngineClient | null,
	request: AnalysisRequest,
	cache: AnalysisResultCache
): EngineContext | null {
	return engineSnapshotFromClient(fen, client) ?? cache.get(fen, request);
}

/**
 * A preview is a transient Analysis-tab lens. It is only active while it
 * belongs to the focused position, the board is in play mode and the engine
 * still shows the same variation.
 */
export function activePreviewFor(
	board: Pick<PhysicalBoard, 'preview' | 'fen' | 'mode'>,
	rightTab: string,
	lines: PvLine[]
): PreviewState | null {
	const preview = board.preview;
	if (!preview) return null;
	if (preview.base !== board.fen || board.mode !== 'play' || rightTab !== 'analysis') return null;
	if (!isPreviewValid(preview, lines)) return null;
	return preview;
}
