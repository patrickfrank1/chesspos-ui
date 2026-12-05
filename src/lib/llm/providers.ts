/** Provider metadata for the OpenAI-compatible LLM integrations. */

export type LlmProviderId = 'openai' | 'deepseek' | 'moonshot' | 'zai' | 'custom';

export interface LlmProviderInfo {
	readonly id: LlmProviderId;
	readonly label: string;
	readonly description: string;
	readonly defaultModel: string;
	readonly defaultBaseUrl: string;
	readonly envKey: string;
}

export const LLM_PROVIDERS: readonly LlmProviderInfo[] = Object.freeze([
	{
		id: 'openai',
		label: 'OpenAI',
		description: 'Official OpenAI API.',
		defaultModel: 'gpt-4o-mini',
		defaultBaseUrl: 'https://api.openai.com/v1',
		envKey: 'OPENAI_API_KEY'
	},
	{
		id: 'deepseek',
		label: 'DeepSeek',
		description: 'DeepSeek chat and reasoning models.',
		defaultModel: 'deepseek-v4-flash',
		defaultBaseUrl: 'https://api.deepseek.com',
		envKey: 'DEEPSEEK_API_KEY'
	},
	{
		id: 'moonshot',
		label: 'Moonshot AI (Kimi)',
		description: 'Kimi models from Moonshot AI.',
		defaultModel: 'kimi-k3',
		defaultBaseUrl: 'https://api.moonshot.ai/v1',
		envKey: 'MOONSHOT_API_KEY'
	},
	{
		id: 'zai',
		label: 'Z.AI (GLM)',
		description: 'GLM models from Z.AI / Zhipu.',
		defaultModel: 'glm-5.3',
		defaultBaseUrl: 'https://api.z.ai/api/paas/v4',
		envKey: 'ZAI_API_KEY'
	},
	{
		id: 'custom',
		label: 'Custom (OpenAI-compatible)',
		description: 'Any endpoint that speaks the OpenAI chat-completions API.',
		defaultModel: '',
		defaultBaseUrl: '',
		envKey: 'LLM_API_KEY'
	}
]);

export function isLlmProviderId(value: unknown): value is LlmProviderId {
	return LLM_PROVIDERS.some((provider) => provider.id === value);
}

export function findLlmProvider(id: LlmProviderId): LlmProviderInfo {
	const provider = LLM_PROVIDERS.find((candidate) => candidate.id === id);
	if (!provider) throw new Error(`Unknown LLM provider: ${id}`);
	return provider;
}

/** Normalise a base URL so defaults and overrides can be compared safely. */
export function normalizeBaseUrl(value: string | undefined): string {
	return (value ?? '').trim().replace(/\/+$/, '');
}
