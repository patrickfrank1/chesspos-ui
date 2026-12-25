// Shared persistent cache for engine binaries, networks and ONNX models.
// Plain JavaScript so browser workers can import it directly; the page-facing
// download helper consumes the same cache name through engineAssetCache().
export const ENGINE_CACHE_NAME = 'chesspos-engines-v1';

/**
 * @typedef {{
 *   match(key: string): Promise<Response | null | undefined>;
 *   put(key: string, response: Response): Promise<void>;
 * }} EngineCache
 */

/**
 * @typedef {{
 *   location?: { href: string; origin?: string };
 *   caches?: { open(name: string): Promise<EngineCache> };
 *   fetch?: typeof fetch;
 * }} EngineCacheScope
 */

/** @type {WeakSet<EngineCacheScope>} */
const installedScopes = new WeakSet();

/**
 * @param {string | URL} url
 * @param {EngineCacheScope} scope
 * @returns {string}
 */
function cacheKey(url, scope) {
	const base = scope.location?.href;

	try {
		return new URL(String(url), base).href;
	} catch {
		return String(url);
	}
}

/**
 * @param {string | URL} url
 * @param {EngineCacheScope} scope
 * @returns {boolean}
 */
function isSameOrigin(url, scope) {
	const base = scope.location?.href;
	if (!base) return true;

	try {
		return new URL(String(url), base).origin === new URL(base).origin;
	} catch {
		return false;
	}
}

/**
 * Only cache our own engine assets, never arbitrary application requests.
 * @param {string | URL} url
 * @param {EngineCacheScope} [scope]
 * @returns {boolean}
 */
export function isCacheableEngineUrl(url, scope = /** @type {EngineCacheScope} */ (globalThis)) {
	if (!isSameOrigin(url, scope)) return false;

	try {
		const path = new URL(String(url), scope.location?.href).pathname;
		return path.startsWith('/lc0/') || path.startsWith('/engine/') || path.endsWith('.wasm');
	} catch {
		return false;
	}
}

/**
 * @param {EngineCacheScope} scope
 * @returns {Promise<EngineCache | null>}
 */
async function openCache(scope) {
	const storage = scope.caches;
	if (!storage || typeof storage.open !== 'function') return null;

	try {
		return await storage.open(ENGINE_CACHE_NAME);
	} catch {
		return null;
	}
}

/**
 * Fetch wrapper for engine workers. Leela downloads its network and ONNX model
 * through the worker's global fetch, so replacing it lets those large files use
 * Cache Storage without changing the lc0 package.
 * @param {EngineCacheScope} [scope]
 */
export function installFetchCache(scope = /** @type {EngineCacheScope} */ (globalThis)) {
	if (!scope || installedScopes.has(scope) || typeof scope.fetch !== 'function') return;
	installedScopes.add(scope);

	const originalFetch = scope.fetch;

	scope.fetch = async (input, init) => {
		const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
		const body = init?.body;
		const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url;

		if (
			method.toUpperCase() !== 'GET' ||
			(body !== undefined && body !== null) ||
			!url ||
			!isCacheableEngineUrl(url, scope)
		) {
			return originalFetch.call(scope, input, init);
		}

		const key = cacheKey(url, scope);
		const cache = await openCache(scope);

		if (cache) {
			try {
				const hit = await cache.match(key);
				if (hit) return hit;
			} catch {
				// A broken cache must never prevent the engine from loading.
			}
		}

		const response = await originalFetch.call(scope, input, init);

		if (cache && response.ok) {
			try {
				const copy = response.clone();
				void cache.put(key, copy).catch(() => {});
			} catch {
				// Ignore cloning failures and continue with the network response.
			}
		}

		return response;
	};
}

/**
 * Cache Storage adapter used by downloadWasm() in the page.
 * @param {EngineCacheScope} [scope]
 * @returns {{
 *   get(url: string): Promise<Blob | null>;
 *   put(url: string, blob: Blob): Promise<void>;
 * }}
 */
export function engineAssetCache(scope = /** @type {EngineCacheScope} */ (globalThis)) {
	return {
		/** @param {string} url */
		async get(url) {
			const cache = await openCache(scope);
			if (!cache) return null;

			try {
				const response = await cache.match(cacheKey(url, scope));
				if (!response) return null;

				const blob = await response.blob();
				return blob.size > 0 ? blob : null;
			} catch {
				return null;
			}
		},

		/**
		 * @param {string} url
		 * @param {Blob} blob
		 */
		async put(url, blob) {
			const cache = await openCache(scope);
			if (!cache) return;

			try {
				await cache.put(
					cacheKey(url, scope),
					new Response(blob, {
						headers: { 'content-type': blob.type || 'application/octet-stream' }
					})
				);
			} catch {
				// Quota errors and private-mode restrictions just mean no cache.
			}
		}
	};
}
