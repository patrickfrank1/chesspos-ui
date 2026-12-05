export interface DownloadProgress {
	loaded: number;
	total: number;
}

export interface DownloadDeps {
	fetch: typeof fetch;
	createObjectURL: (blob: Blob) => string;
}

export function downloadPercent(progress: DownloadProgress | null): number | null {
	if (!progress || progress.total <= 0) return null;

	return Math.min(100, Math.round((progress.loaded / progress.total) * 100));
}

/**
 * Downloads the engine binary with byte-level progress. The engine normally
 * fetches the WebAssembly file itself, which hides the download; handing it a
 * blob URL lets us report the progress accurately first.
 */
export async function downloadWasm(
	url: string,
	onProgress: (progress: DownloadProgress) => void,
	deps: DownloadDeps = {
		// Calling a bare `fetch` as `deps.fetch()` changes its receiver, which
		// browsers reject with "Illegal invocation".
		fetch: globalThis.fetch.bind(globalThis),
		createObjectURL: (blob) => URL.createObjectURL(blob)
	}
): Promise<string> {
	const response = await deps.fetch(url);
	if (!response.ok) {
		throw new Error(`The engine download failed with status ${response.status}.`);
	}

	const total = Number(response.headers.get('content-length') ?? 0);

	if (!response.body) {
		const blob = await response.blob();
		onProgress({ loaded: blob.size, total: blob.size });
		return deps.createObjectURL(blob);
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

	return deps.createObjectURL(blob);
}
