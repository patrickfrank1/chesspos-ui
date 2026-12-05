import type { LanguageModel } from 'ai';
import { findLlmProvider, normalizeBaseUrl, type LlmProviderId } from './providers.js';

export type ApiKeyEnvironment = Record<string, string | undefined>;

export interface LlmConnection {
	provider: LlmProviderId;
	model: string;
	baseUrl?: string;
	apiKey: string;
}

/**
 * Resolve the key used for a request.
 *
 * A user-supplied key always wins. An environment key is only used when the
 * request goes to the provider's default endpoint or to the explicitly
 * configured `LLM_BASE_URL`; this prevents an environment credential from being
 * forwarded to an arbitrary custom endpoint.
 */
export function resolveApiKey(input: {
	userKey?: string;
	provider: LlmProviderId;
	baseUrl?: string;
	env: ApiKeyEnvironment;
}): string | undefined {
	const userKey = input.userKey?.trim();
	if (userKey) return userKey;

	const info = findLlmProvider(input.provider);
	const requested = normalizeBaseUrl(input.baseUrl);
	const configured = normalizeBaseUrl(input.env.LLM_BASE_URL);
	const allowed =
		!requested ||
		requested === normalizeBaseUrl(info.defaultBaseUrl) ||
		(requested.length > 0 && requested === configured);

	if (!allowed) return undefined;

	return (
		input.env[info.envKey]?.trim() ||
		input.env.LLM_API_KEY?.trim() ||
		input.env.EXPLANATION_API_KEY?.trim() ||
		undefined
	);
}

/** Build the provider-specific language model used by `streamText`. */
export async function createLanguageModel(connection: LlmConnection): Promise<LanguageModel> {
	const baseURL = connection.baseUrl?.trim() || undefined;

	switch (connection.provider) {
		case 'openai': {
			const { createOpenAI } = await import('@ai-sdk/openai');
			return createOpenAI({ apiKey: connection.apiKey, baseURL })(connection.model);
		}
		case 'deepseek': {
			const { createDeepSeek } = await import('@ai-sdk/deepseek');
			return createDeepSeek({ apiKey: connection.apiKey, baseURL })(connection.model);
		}
		case 'moonshot': {
			const { createMoonshotAI } = await import('@ai-sdk/moonshotai');
			return createMoonshotAI({ apiKey: connection.apiKey, baseURL })(connection.model);
		}
		case 'zai': {
			const { createZai } = await import('@ai-sdk/zai');
			return createZai({ apiKey: connection.apiKey, baseURL })(connection.model);
		}
		case 'custom': {
			if (!baseURL) {
				throw new Error('A base URL is required for the custom OpenAI-compatible provider.');
			}
			const { createOpenAICompatible } = await import('@ai-sdk/openai-compatible');
			return createOpenAICompatible({
				name: 'custom',
				apiKey: connection.apiKey,
				baseURL
			})(connection.model);
		}
	}
}
