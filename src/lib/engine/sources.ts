import fullMultiSource from 'stockfish/bin/stockfish-19.js?raw';
import fullSingleSource from 'stockfish/bin/stockfish-19-single.js?raw';
import liteMultiSource from 'stockfish/bin/stockfish-19-lite.js?raw';
import liteSingleSource from 'stockfish/bin/stockfish-19-lite-single.js?raw';
import type { EngineId, EngineVariant } from './engines.js';

/**
 * The engine scripts, served by the `/engine/[engine]/[variant].js` route so
 * that the isolation headers always travel with them.
 */
export const ENGINE_SOURCES: Record<EngineId, Record<EngineVariant, string>> = {
	lite: { multi: liteMultiSource, single: liteSingleSource },
	full: { multi: fullMultiSource, single: fullSingleSource }
};

export function engineSource(
	engine: string | undefined,
	variant: string | undefined
): string | null {
	if (!engine || !(engine in ENGINE_SOURCES)) return null;
	if (variant !== 'multi' && variant !== 'single') return null;

	return ENGINE_SOURCES[engine as EngineId][variant];
}
