import lc0Wasm from 'lczero-wasm/lc0-engine.wasm?url';
import fullMultiWasm from 'stockfish/bin/stockfish-19.wasm?url';
import fullSingleWasm from 'stockfish/bin/stockfish-19-single.wasm?url';
import liteMultiWasm from 'stockfish/bin/stockfish-19-lite.wasm?url';
import liteSingleWasm from 'stockfish/bin/stockfish-19-lite-single.wasm?url';
import { DEFAULT_LC0_NETWORK, findLc0Network, type Lc0NetworkId } from './lc0.js';

export type EngineId = 'lite' | 'full' | 'lc0';
export type EngineVariant = 'single' | 'multi';
export type EngineKind = 'stockfish' | 'lc0';
export type EngineFamilyId = 'stockfish' | 'lc0';

export interface EngineFamily {
	id: EngineFamilyId;
	name: string;
	description: string;
	size: string;
}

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
	description: string;
	size: string;
	wasm: Record<EngineVariant, string>;
}

export const ENGINES: Engine[] = [
	{
		id: 'lite',
		kind: 'stockfish',
		name: 'Stockfish 19 Lite',
		description: 'Fast and small. A good default for quick analysis and older machines.',
		size: '1.8 MB',
		wasm: { multi: liteMultiWasm, single: liteSingleWasm }
	},
	{
		id: 'full',
		kind: 'stockfish',
		name: 'Stockfish 19 Full',
		description: 'The strongest Stockfish build. Searches deeper, but the download is much larger.',
		size: '94 MB',
		wasm: { multi: fullMultiWasm, single: fullSingleWasm }
	},
	{
		id: 'lc0',
		kind: 'lc0',
		name: 'Leela Chess Zero',
		description:
			'Neural engine. The network you pick sets its strength and whether it plays like a human.',
		size: '38 MB',
		wasm: { multi: lc0Wasm, single: lc0Wasm }
	}
];

export const STOCKFISH_BUILDS = ENGINES.filter((engine) => engine.kind === 'stockfish');

export const ENGINE_FAMILIES: EngineFamily[] = [
	{
		id: 'stockfish',
		name: 'Stockfish 19',
		description: 'Classical engine with very strong tactics.',
		size: '1.8 MB or 94 MB'
	},
	{
		id: 'lc0',
		name: 'Leela Chess Zero',
		description: 'Neural engine with classical and human-like networks.',
		size: '38 MB + network'
	}
];

export const DEFAULT_ENGINE: EngineId = 'lite';

export function findEngine(id: EngineId): Engine {
	const engine = ENGINES.find((candidate) => candidate.id === id);
	if (!engine) throw new Error(`Unknown engine: ${id}`);
	return engine;
}

export function engineFamilyId(id: EngineId): EngineFamilyId {
	return id === 'lc0' ? 'lc0' : 'stockfish';
}

export function findEngineFamily(id: EngineFamilyId): EngineFamily {
	const family = ENGINE_FAMILIES.find((candidate) => candidate.id === id);
	if (!family) throw new Error(`Unknown engine family: ${id}`);
	return family;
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
