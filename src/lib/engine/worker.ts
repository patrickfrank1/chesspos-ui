import type { EngineAssets } from './engines.js';

export interface WorkerLike {
	postMessage(message: string | object): void;
	onmessage: ((event: MessageEvent<string>) => void) | null;
	onerror: ((event: ErrorEvent) => void) | null;
	terminate(): void;
}

export interface WorkerInit {
	type?: 'classic' | 'module';
}

export type SpawnWorker = (url: string, options?: WorkerInit) => WorkerLike;

/**
 * The Stockfish engine reads the WebAssembly location from the hash of its own
 * URL, so the script and the binary can be served from different places. Leela
 * downloads the binary itself and receives it in a setup message instead.
 */
export function workerUrl(assets: EngineAssets): string {
	if (assets.module) return assets.script;
	return `${assets.script}#${assets.wasm}`;
}

export function createEngineWorker(
	assets: EngineAssets,
	spawn: SpawnWorker = (url, options) => new Worker(url, options)
): WorkerLike {
	return spawn(workerUrl(assets), assets.module ? { type: 'module' } : undefined);
}
