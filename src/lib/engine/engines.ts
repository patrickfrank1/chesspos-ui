import lc0Wasm from 'lczero-wasm/lc0-engine.wasm?url';
import fullMultiWasm from 'stockfish/bin/stockfish-19.wasm?url';
import fullSingleWasm from 'stockfish/bin/stockfish-19-single.wasm?url';
import liteMultiWasm from 'stockfish/bin/stockfish-19-lite.wasm?url';
import liteSingleWasm from 'stockfish/bin/stockfish-19-lite-single.wasm?url';
import { DEFAULT_LC0_NETWORK, findLc0Network, type Lc0NetworkId } from './lc0.js';

export type EngineId = 'lite' | 'full' | 'lc0';
export type EngineVariant = 'single' | 'multi';
export type EngineKind = 'stockfish' | 'lc0';

export interface EngineAssets {
	script: string;
	wasm: string;
	/** The engine is a module worker rather than a classic one. */
	module?: boolean;
	/** Extra setup the worker needs before it accepts UCI commands. */
	init?: Lc0Init;
}

export interface Lc0Init {
	type: 'init';
	/** The network file, or undefined to use the embedded one. */
	network?: string;
	onnx: string;
}

export interface Engine {
	id: EngineId;
	kind: EngineKind;
	name: string;
	size: string;
	wasm: Record<EngineVariant, string>;
}

export const ENGINES: Engine[] = [
	{
		id: 'lite',
		kind: 'stockfish',
		name: 'Stockfish 19 Lite',
		size: '1.8 MB',
		wasm: { multi: liteMultiWasm, single: liteSingleWasm }
	},
	{
		id: 'full',
		kind: 'stockfish',
		name: 'Stockfish 19 Full',
		size: '94 MB',
		wasm: { multi: fullMultiWasm, single: fullSingleWasm }
	},
	{
		id: 'lc0',
		kind: 'lc0',
		name: 'Leela Chess Zero',
		size: '38 MB',
		wasm: { multi: lc0Wasm, single: lc0Wasm }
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
	if (engine.kind === 'lc0') return '/engine/lc0-worker.js';
	return `/engine/${engine.id}-${selectVariant(isolated)}.js`;
}

export function engineAssets(
	engine: Engine,
	isolated: boolean,
	network: Lc0NetworkId = DEFAULT_LC0_NETWORK
): EngineAssets {
	if (engine.kind === 'lc0') {
		const chosen = findLc0Network(network);

		return {
			script: scriptUrl(engine, isolated),
			wasm: engine.wasm[selectVariant(isolated)],
			module: true,
			init: { type: 'init', network: chosen.network, onnx: chosen.model }
		};
	}

	const variant = selectVariant(isolated);
	return { script: scriptUrl(engine, isolated), wasm: engine.wasm[variant] };
}

export function threadsAvailable(isolated: boolean): boolean {
	return isolated;
}

export function variantLabel(variant: EngineVariant): string {
	return variant === 'multi' ? 'multi-threaded' : 'single-threaded';
}
