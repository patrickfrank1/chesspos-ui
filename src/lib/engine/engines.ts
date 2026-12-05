import fullMultiWasm from 'stockfish/bin/stockfish-19.wasm?url';
import fullSingleWasm from 'stockfish/bin/stockfish-19-single.wasm?url';
import liteMultiWasm from 'stockfish/bin/stockfish-19-lite.wasm?url';
import liteSingleWasm from 'stockfish/bin/stockfish-19-lite-single.wasm?url';

export type EngineId = 'lite' | 'full';
export type EngineVariant = 'single' | 'multi';

export interface EngineAssets {
	script: string;
	wasm: string;
}

export interface Engine {
	id: EngineId;
	name: string;
	size: string;
	wasm: Record<EngineVariant, string>;
}

export const ENGINES: Engine[] = [
	{
		id: 'lite',
		name: 'Stockfish 19 Lite',
		size: '1.8 MB',
		wasm: { multi: liteMultiWasm, single: liteSingleWasm }
	},
	{
		id: 'full',
		name: 'Stockfish 19 Full',
		size: '94 MB',
		wasm: { multi: fullMultiWasm, single: fullSingleWasm }
	}
];

export const DEFAULT_ENGINE: EngineId = 'lite';

export function findEngine(id: EngineId): Engine {
	const engine = ENGINES.find((candidate) => candidate.id === id);
	if (!engine) throw new Error(`Unknown engine: ${id}`);
	return engine;
}

/** Multi-threaded builds need the page to be cross-origin isolated. */
export function selectVariant(isolated: boolean): EngineVariant {
	return isolated ? 'multi' : 'single';
}

/**
 * The script is served by our own route rather than as a static asset: Chrome
 * requires a worker's own response to carry the isolation headers, and static
 * assets bypass the server hooks.
 */
export function scriptUrl(engine: Engine, isolated: boolean): string {
	return `/engine/${engine.id}-${selectVariant(isolated)}.js`;
}

export function engineAssets(engine: Engine, isolated: boolean): EngineAssets {
	const variant = selectVariant(isolated);
	return { script: scriptUrl(engine, isolated), wasm: engine.wasm[variant] };
}

export function threadsAvailable(isolated: boolean): boolean {
	return isolated;
}

export function variantLabel(variant: EngineVariant): string {
	return variant === 'multi' ? 'multi-threaded' : 'single-threaded';
}
