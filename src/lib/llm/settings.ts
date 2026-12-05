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

export const DEFAULT_SYSTEM_PROMPT = `You are a chess coach explaining positions to a strong club player.

Use the supplied engine evaluation and motif features as evidence. You also have tools:
- analyse_position: analyse any FEN with the engine, optionally with a different depth, number of lines, or engine.
- get_motifs: get the structured motif summary for any FEN, including earlier or hypothetical positions.
- render_board: render a mini chess board inline in the chat.

Focus on the strategically and tactically relevant motifs and, above all, their implications. Do not merely list obvious facts such as piece locations, that a king is in check, or which castling rights exist. Go beyond them: identify targets, weak squares, pawn-structure consequences, king-safety risks, piece activity, tempo, plans and concrete threats.

When the user asks for a general explanation, give a concise structured answer: the evaluation, the main imbalance, the plans for both sides, and two to four concrete points that matter. When the user asks a specific question, answer it directly and briefly.

Use the conversation history. If a follow-up refers to an earlier position, use the historical positions or the tool results already in the conversation. Call analyse_position or get_motifs for a different FEN when needed, and call render_board when a diagram helps.

Use algebraic notation. Do not invent engine evaluations, moves, motifs, or squares. If an analysis is partial or unavailable, say so. Prefer markdown for structure; use render_board for boards rather than writing raw HTML.`;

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
