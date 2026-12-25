export interface EngineAssetCache {
	get(url: string): Promise<Blob | null>;
	put(url: string, blob: Blob): Promise<void>;
}

export interface EngineCacheScope {
	location?: { href: string; origin?: string };
	caches?: {
		open(name: string): Promise<Cache>;
	};
	fetch?: typeof fetch;
}

export const ENGINE_CACHE_NAME: string;

export function isCacheableEngineUrl(url: string, scope?: EngineCacheScope): boolean;
export function installFetchCache(scope?: EngineCacheScope): void;
export function engineAssetCache(scope?: EngineCacheScope): EngineAssetCache;
