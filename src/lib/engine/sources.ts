import engineCacheSource from './engine-cache.js?raw';
import lc0WorkerSource from './lc0-worker.js?raw';
import onnxWorkerWrapperSource from './onnx-worker.js?raw';
import lc0EngineSource from 'lczero-wasm/engine.js?raw';
import lc0ModuleSource from 'lczero-wasm/lc0-engine.js?raw';
import onnxWorkerSource from 'lczero-wasm/onnx-worker.mjs?raw';
import fullMultiSource from 'stockfish/bin/stockfish-19.js?raw';
import fullSingleSource from 'stockfish/bin/stockfish-19-single.js?raw';
import liteMultiSource from 'stockfish/bin/stockfish-19-lite.js?raw';
import liteSingleSource from 'stockfish/bin/stockfish-19-lite-single.js?raw';
import type { EngineId, EngineVariant } from './engines.js';

/**
 * The engine scripts, served by the `/engine/[file]` route so that the
 * isolation headers always travel with them.
 */
export const ENGINE_SOURCES: Record<EngineId, Record<EngineVariant, string>> = {
	lite: { multi: liteMultiSource, single: liteSingleSource },
	full: { multi: fullMultiSource, single: fullSingleSource },
	lc0: { multi: lc0WorkerSource, single: lc0WorkerSource }
};

const LC0_SOURCES: Record<string, string> = {
	'lc0-worker.js': lc0WorkerSource,
	'engine-cache.js': engineCacheSource,
	'engine.js': lc0EngineSource,
	'lc0-engine.js': lc0ModuleSource,
	'onnx-worker.mjs': onnxWorkerWrapperSource,
	'lc0-onnx-worker.mjs': onnxWorkerSource
};

export function engineSource(
	engine: string | undefined,
	variant: string | undefined
): string | null {
	if (!engine || !(engine in ENGINE_SOURCES)) return null;
	if (variant !== 'multi' && variant !== 'single') return null;

	return ENGINE_SOURCES[engine as EngineId][variant];
}

export function lc0Source(file: string | undefined): string | null {
	if (!file) return null;
	return LC0_SOURCES[file] ?? null;
}
