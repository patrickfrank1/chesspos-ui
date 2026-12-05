import type { EngineAssets } from './engines.js';

export interface WorkerLike {
	postMessage(message: string): void;
	onmessage: ((event: MessageEvent<string>) => void) | null;
	onerror: ((event: ErrorEvent) => void) | null;
	terminate(): void;
}

export type SpawnWorker = (url: string) => WorkerLike;

/**
 * The engine reads the WebAssembly location from the hash of its own URL, so
 * the script and the binary can be served from different places.
 */
export function workerUrl(assets: EngineAssets): string {
	return `${assets.script}#${assets.wasm}`;
}

export function createEngineWorker(
	assets: EngineAssets,
	spawn: SpawnWorker = (url) => new Worker(url)
): WorkerLike {
	return spawn(workerUrl(assets));
}
