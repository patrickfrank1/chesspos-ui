import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import {
	downloadPercent,
	downloadWasm,
	type DownloadDeps,
	type DownloadProgress
} from '../lib/engine/download.js';
import { installFetchCache } from '../lib/engine/engine-cache.js';
import type { EngineCacheScope } from '../lib/engine/engine-cache.js';

const feature = await loadFeature('./engine-download.feature');

class MemoryAssetCache {
	entries = new Map<string, Blob>();
	failRead = false;
	failWrite = false;

	get(url: string) {
		if (this.failRead) return Promise.reject(new Error('cache read failed'));
		return Promise.resolve(this.entries.get(url) ?? null);
	}

	put(url: string, blob: Blob) {
		if (this.failWrite) return Promise.reject(new Error('cache write failed'));
		this.entries.set(url, blob);
		return Promise.resolve();
	}
}

function twoChunkResponse(bytes: number): Response {
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(new Uint8Array(bytes).fill(1));
			controller.enqueue(new Uint8Array(bytes).fill(2));
			controller.close();
		}
	});

	return new Response(body, {
		headers: { 'content-length': String(bytes * 2) }
	});
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Report the download progress', ({ Given, When, Then, And }) => {
		let response: Response;
		const progresses: DownloadProgress[] = [];
		let blob: Blob | null = null;
		let url = '';

		const deps: DownloadDeps = {
			fetch: () => Promise.resolve(response),
			createObjectURL: (value) => {
				blob = value;
				return 'blob:engine';
			}
		};

		Given('a WebAssembly file in two chunks of {int} bytes', (_ctx, bytes: number) => {
			const body = new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(new Uint8Array(bytes).fill(1));
					controller.enqueue(new Uint8Array(bytes).fill(2));
					controller.close();
				}
			});

			response = new Response(body, {
				headers: { 'content-length': String(bytes * 2) }
			});
		});

		When('the engine file is downloaded', async () => {
			url = await downloadWasm('/engine.wasm', (progress) => progresses.push(progress), deps);
		});

		Then('the download starts at {int} percent', (_ctx, percent: number) => {
			expect(downloadPercent(progresses[0])).toBe(percent);
		});

		And('the download reaches {int} percent', (_ctx, percent: number) => {
			expect(progresses.map((progress) => downloadPercent(progress))).toContain(percent);
		});

		And('the download finishes at {int} percent', (_ctx, percent: number) => {
			expect(downloadPercent(progresses[progresses.length - 1])).toBe(percent);
		});

		And('the engine file is handed over as a blob', () => {
			expect(url).toBe('blob:engine');
			expect(blob).toBeInstanceOf(Blob);
			expect(blob?.type).toBe('application/wasm');
			expect(blob?.size).toBe(100);
		});
	});

	Scenario('There is no percentage without a size', ({ Given, When, Then }) => {
		let progress: DownloadProgress;

		Given('a download with no known size', () => {
			progress = { loaded: 10, total: 0 };
		});

		When('the progress is shown', () => {
			expect(downloadPercent(progress)).toBeNull();
		});

		Then('there is no percentage', () => {
			expect(downloadPercent(progress)).toBeNull();
		});
	});

	Scenario('Call the global fetch with its receiver', ({ Given, When, Then }) => {
		const originalFetch = globalThis.fetch;
		const originalCreateObjectURL = URL.createObjectURL.bind(URL);
		let usedGlobalReceiver = false;

		Given('a global fetch which records its receiver', () => {
			const body = new Response(new Uint8Array([1, 2, 3]), {
				headers: { 'content-length': '3' }
			});

			globalThis.fetch = function (this: unknown) {
				usedGlobalReceiver = this === globalThis;
				return Promise.resolve(body);
			};

			URL.createObjectURL = () => 'blob:engine';
		});

		When('the engine file is downloaded without overrides', async () => {
			await downloadWasm('/engine.wasm', () => {});
		});

		Then('fetch is called with the global receiver', () => {
			expect(usedGlobalReceiver).toBe(true);
			globalThis.fetch = originalFetch;
			URL.createObjectURL = originalCreateObjectURL;
		});
	});

	Scenario('Cache a downloaded engine file for the next visit', ({ Given, When, Then, And }) => {
		let response: Response;
		const cache = new MemoryAssetCache();
		let blob: Blob | null = null;

		const deps: DownloadDeps = {
			fetch: () => Promise.resolve(response),
			createObjectURL: (value) => {
				blob = value;
				return 'blob:engine';
			},
			cache
		};

		Given('a WebAssembly file in two chunks of {int} bytes', (_ctx, bytes: number) => {
			response = twoChunkResponse(bytes);
		});

		And('an empty engine file cache', () => {
			expect(cache.entries.size).toBe(0);
		});

		When('the engine file is downloaded', async () => {
			await downloadWasm('/engine.wasm', () => {}, deps);
		});

		Then('the engine file is stored in the cache', () => {
			expect(cache.entries.has('/engine.wasm')).toBe(true);
		});

		And('the cached engine file has {int} bytes', (_ctx, bytes: number) => {
			const cached = cache.entries.get('/engine.wasm');
			expect(cached).toBeInstanceOf(Blob);
			expect(cached?.size).toBe(bytes);
			expect(blob?.size).toBe(bytes);
		});
	});

	Scenario('Reuse a cached engine file across reloads', ({ Given, When, Then, And }) => {
		const cache = new MemoryAssetCache();
		const progresses: DownloadProgress[] = [];
		let fetched = 0;
		let blob: Blob | null = null;

		const deps: DownloadDeps = {
			fetch: () => {
				fetched += 1;
				return Promise.resolve(twoChunkResponse(50));
			},
			createObjectURL: (value) => {
				blob = value;
				return 'blob:cached';
			},
			cache
		};

		Given('an engine file of {int} bytes in the cache', (_ctx, bytes: number) => {
			cache.entries.set(
				'/engine.wasm',
				new Blob([new Uint8Array(bytes)], { type: 'application/wasm' })
			);
		});

		When('the engine file is downloaded', async () => {
			await downloadWasm('/engine.wasm', (progress) => progresses.push(progress), deps);
		});

		Then('the engine file is not fetched from the network', () => {
			expect(fetched).toBe(0);
		});

		And('the cached engine file is handed over as a blob', () => {
			expect(blob).toBeInstanceOf(Blob);
			expect(blob?.size).toBe(100);
		});

		And('the download finishes at {int} percent', (_ctx, percent: number) => {
			expect(downloadPercent(progresses[progresses.length - 1])).toBe(percent);
		});
	});

	Scenario('Fall back to the network when the cache fails', ({ Given, When, Then, And }) => {
		const cache = new MemoryAssetCache();
		let response: Response;
		let blob: Blob | null = null;

		const deps: DownloadDeps = {
			fetch: () => Promise.resolve(response),
			createObjectURL: (value) => {
				blob = value;
				return 'blob:engine';
			},
			cache
		};

		Given('an engine file cache which fails', () => {
			cache.failRead = true;
			cache.failWrite = true;
		});

		And('a WebAssembly file in two chunks of {int} bytes', (_ctx, bytes: number) => {
			response = twoChunkResponse(bytes);
		});

		When('the engine file is downloaded', async () => {
			await downloadWasm('/engine.wasm', () => {}, deps);
		});

		Then('the engine file is handed over as a blob', () => {
			expect(blob).toBeInstanceOf(Blob);
			expect(blob?.size).toBe(100);
		});
	});

	Scenario(
		'Cache Leela network and model downloads in the worker',
		({ Given, When, Then, And }) => {
			const entries = new Map<string, Response>();
			let fetched = 0;
			let scope: EngineCacheScope;
			let first: Response;
			let second: Response;

			Given('a worker with an empty cache', () => {
				const cache = {
					match(key: string) {
						const hit = entries.get(String(key));
						return Promise.resolve(hit ? hit.clone() : undefined);
					},
					put(key: string, response: Response) {
						entries.set(String(key), response);
						return Promise.resolve();
					}
				};

				scope = {
					location: {
						href: 'http://localhost:5173/engine/lc0-worker.js',
						origin: 'http://localhost:5173'
					},
					caches: {
						open: () => Promise.resolve(cache)
					},
					fetch: () => {
						fetched += 1;
						return Promise.resolve(
							new Response(new Uint8Array([1, 2, 3]), {
								headers: { 'content-type': 'application/octet-stream' }
							})
						);
					}
				} as unknown as EngineCacheScope;

				installFetchCache(scope);
			});

			When('the worker downloads {string}', async (_ctx, url: string) => {
				first = await scope.fetch!(url);
				expect(new Uint8Array(await first.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
			});

			Then('the model is stored in the cache', () => {
				expect(entries.has('http://localhost:5173/lc0/models/default.onnx')).toBe(true);
			});

			When('the worker downloads {string} again', async (_ctx, url: string) => {
				second = await scope.fetch!(url);
				expect(new Uint8Array(await second.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
			});

			Then('the second worker download comes from the cache', () => {
				expect(second).toBeInstanceOf(Response);
				expect(fetched).toBe(1);
			});

			And('the network was fetched once', () => {
				expect(fetched).toBe(1);
			});
		}
	);
});
