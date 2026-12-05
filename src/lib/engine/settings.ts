import type { EngineId } from './engines.js';
import { DEFAULT_LC0_NETWORK, isLc0NetworkId, type Lc0NetworkId } from './lc0.js';

export interface AnalysisSettings {
	engine: EngineId;
	network: Lc0NetworkId;
	depth: number;
	infinite: boolean;
	multipv: number;
	hash: number;
	threads: number;
	raw: boolean;
	advanced: boolean;
}

export const SETTINGS_KEY = 'chesspos.analysis.settings';
export const DEPTH_OPTIONS = Array.from({ length: 30 }, (_, index) => index + 1);
export const MULTIPV_OPTIONS = [1, 2, 3, 4, 5];
export const HASH_OPTIONS = [16, 32, 64, 128, 256, 512];
export const THREADS_MAX = 32;

export const DEFAULT_SETTINGS: AnalysisSettings = {
	engine: 'lite',
	network: DEFAULT_LC0_NETWORK,
	depth: 12,
	infinite: false,
	multipv: 1,
	hash: 64,
	threads: 1,
	raw: false,
	advanced: false
};

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

function finite(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The closest allowed option, so a hand-edited value stays selectable. */
function snap(value: unknown, options: number[], fallback: number): number {
	const target = finite(value, fallback);
	return options.reduce(
		(best, option) => (Math.abs(option - target) < Math.abs(best - target) ? option : best),
		options[0]
	);
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
	return Math.min(max, Math.max(min, Math.round(finite(value, fallback))));
}

export function normalizeSettings(value: unknown): AnalysisSettings {
	const input = (
		typeof value === 'object' && value !== null ? value : {}
	) as Partial<AnalysisSettings>;

	return {
		engine: input.engine === 'full' || input.engine === 'lc0' ? input.engine : 'lite',
		network: isLc0NetworkId(input.network) ? input.network : DEFAULT_LC0_NETWORK,
		depth: snap(input.depth, DEPTH_OPTIONS, 12),
		infinite: input.infinite === true,
		multipv: snap(input.multipv, MULTIPV_OPTIONS, 1),
		hash: snap(input.hash, HASH_OPTIONS, 64),
		threads: clamp(input.threads, 1, THREADS_MAX, 1),
		raw: input.raw === true,
		advanced: input.advanced === true
	};
}

function defaultStorage(): (Reader & Writer) | undefined {
	return typeof localStorage === 'undefined' ? undefined : localStorage;
}

export function loadSettings(storage: Reader | undefined = defaultStorage()): AnalysisSettings {
	const raw = storage?.getItem(SETTINGS_KEY);
	if (!raw) return { ...DEFAULT_SETTINGS };

	try {
		return normalizeSettings(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_SETTINGS };
	}
}

export function saveSettings(
	settings: AnalysisSettings,
	storage: Writer | undefined = defaultStorage()
): void {
	storage?.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
