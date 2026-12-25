import { engineAssetCache, type EngineAssetCache } from './engine-cache.js';

export interface DownloadProgress {
	loaded: number;
	total: number;
}

export interface DownloadDeps {
	fetch: typeof fetch;
	createObjectURL: (blob: Blob) => string;
	cache?: EngineAssetCache | null;
}

export function downloadPercent(progress: DownloadProgress | null): number | null {
	if (!progress || progress.total <= 0) return null;

	return Math.min(100, Math.round((progress.loaded / progress.total) * 100));
}

async function storeInCache(cache: EngineAssetCache | null | undefined, url: string, blob: Blob) {
	if (!cache) return;

	try {
		await cache.put(url, blob);
	} catch {
		// Caching is an optimisation; a failure must not stop the engine.
	}
}

/**
 * Downloads the engine binary with byte-level progress. The engine normally
 * fetches the WebAssembly file itself, which hides the download; handing it a
 * blob URL lets us report the progress accurately first. The bytes are kept in
 * Cache Storage so later visits and reloads do not fetch them again.
 */
export async function downloadWasm(
	url: string,
	onProgress: (progress: DownloadProgress) => void,
	deps?: Partial<DownloadDeps>
): Promise<string> {
	const fetchImpl = deps?.fetch ?? globalThis.fetch.bind(globalThis);
	const createObjectURL = deps?.createObjectURL ?? ((blob: Blob) => URL.createObjectURL(blob));
	const cache = 'cache' in (deps ?? {}) ? deps?.cache : engineAssetCache();

	if (cache) {
		try {
			const cached = await cache.get(url);
			if (cached && cached.size > 0) {
				onProgress({ loaded: cached.size, total: cached.size });
				return createObjectURL(cached);
			}
		} catch {
			// Fall through to the network when the cache cannot be read.
		}
	}

	const response = await fetchImpl(url);
	if (!response.ok) {
		throw new Error(`The engine download failed with status ${response.status}.`);
	}

	const total = Number(response.headers.get('content-length') ?? 0);

	if (!response.body) {
		const blob = await response.blob();
		onProgress({ loaded: blob.size, total: blob.size });
		await storeInCache(cache, url, blob);
		return createObjectURL(blob);
	}

	const reader = response.body.getReader();
	const chunks: Uint8Array<ArrayBuffer>[] = [];
	let loaded = 0;

	onProgress({ loaded, total });

	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		if (!value) continue;

		chunks.push(new Uint8Array(value));
		loaded += value.length;
		onProgress({ loaded, total: total || loaded });
	}

	const blob = new Blob(chunks, { type: 'application/wasm' });
	onProgress({ loaded, total: total || loaded });
	await storeInCache(cache, url, blob);

	return createObjectURL(blob);
}
