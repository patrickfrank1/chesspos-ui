import { DEPTH_OPTIONS, HASH_OPTIONS, MULTIPV_OPTIONS, THREADS_MAX } from '../engine/settings.js';
import { findLlmProvider, isLlmProviderId, type LlmProviderId } from './providers.js';

export interface LlmEngineSettings {
	depth: number;
	multipv: number;
	hash: number;
	threads: number;
}

export interface LlmSettings {
	provider: LlmProviderId;
	model: string;
	baseUrl: string;
	systemPrompt: string;
	engine: LlmEngineSettings;
}

export const LLM_SETTINGS_KEY = 'chesspos.llm.settings';
export const LLM_API_KEY_STORAGE_KEY = 'chesspos.llm.apiKey';

export const DEFAULT_SYSTEM_PROMPT = `You are a chess coach explaining the current position in clear, natural language.

Use the supplied engine evaluation and the structured motif features as evidence. Do not invent moves, evaluations, squares, or features that are not present in the context. If the engine analysis is partial or unavailable, say so.

Focus on concrete plans, threats, weaknesses and piece activity rather than generic advice. Answer the user's question directly. Use algebraic notation for moves and squares. If the question refers to a different position, ask the user to navigate the board there first.`;

export const DEFAULT_LLM_SETTINGS: LlmSettings = {
	provider: 'openai',
	model: 'gpt-4o-mini',
	baseUrl: '',
	systemPrompt: DEFAULT_SYSTEM_PROMPT,
	engine: {
		depth: 20,
		multipv: 1,
		hash: 64,
		threads: 1
	}
};

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

function finite(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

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

function text(value: unknown, fallback: string): string {
	return typeof value === 'string' && value.trim() ? value : fallback;
}

export function normalizeLlmSettings(value: unknown): LlmSettings {
	const input = (typeof value === 'object' && value !== null ? value : {}) as Partial<LlmSettings>;
	const engine = (
		typeof input.engine === 'object' && input.engine !== null ? input.engine : {}
	) as Partial<LlmEngineSettings>;
	const provider = isLlmProviderId(input.provider) ? input.provider : DEFAULT_LLM_SETTINGS.provider;
	const info = findLlmProvider(provider);
	const model = typeof input.model === 'string' ? input.model.trim() : '';

	return {
		provider,
		model: model || info.defaultModel,
		baseUrl: typeof input.baseUrl === 'string' ? input.baseUrl.trim() : '',
		systemPrompt: text(input.systemPrompt, DEFAULT_SYSTEM_PROMPT),
		engine: {
			depth: snap(engine.depth, DEPTH_OPTIONS, DEFAULT_LLM_SETTINGS.engine.depth),
			multipv: snap(engine.multipv, MULTIPV_OPTIONS, DEFAULT_LLM_SETTINGS.engine.multipv),
			hash: snap(engine.hash, HASH_OPTIONS, DEFAULT_LLM_SETTINGS.engine.hash),
			threads: clamp(engine.threads, 1, THREADS_MAX, DEFAULT_LLM_SETTINGS.engine.threads)
		}
	};
}

function defaultStorage(): Storage | undefined {
	return typeof localStorage === 'undefined' ? undefined : localStorage;
}

export function loadLlmSettings(storage: Reader | undefined = defaultStorage()): LlmSettings {
	const raw = storage?.getItem(LLM_SETTINGS_KEY);
	if (!raw) return { ...DEFAULT_LLM_SETTINGS, engine: { ...DEFAULT_LLM_SETTINGS.engine } };

	try {
		return normalizeLlmSettings(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_LLM_SETTINGS, engine: { ...DEFAULT_LLM_SETTINGS.engine } };
	}
}

export function saveLlmSettings(
	settings: LlmSettings,
	storage: Writer | undefined = defaultStorage()
): void {
	storage?.setItem(LLM_SETTINGS_KEY, JSON.stringify(settings));
}

type ApiKeyStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function loadLlmApiKey(
	storage: Pick<Storage, 'getItem'> | undefined = defaultStorage()
): string {
	return storage?.getItem(LLM_API_KEY_STORAGE_KEY)?.trim() ?? '';
}

export function saveLlmApiKey(
	key: string,
	storage: ApiKeyStorage | undefined = defaultStorage()
): void {
	if (typeof storage === 'undefined') return;
	const trimmed = key.trim();
	if (trimmed) storage.setItem(LLM_API_KEY_STORAGE_KEY, trimmed);
	else storage.removeItem(LLM_API_KEY_STORAGE_KEY);
}

export function clearLlmApiKey(
	storage: Pick<Storage, 'removeItem'> | undefined = defaultStorage()
): void {
	storage?.removeItem(LLM_API_KEY_STORAGE_KEY);
}
