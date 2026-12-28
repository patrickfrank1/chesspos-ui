import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * LLM provider keys. All are optional: a key entered in the app's LLM settings
 * takes precedence, and a provider can be used without an environment key.
 * The validation function trims values and treats an empty string as absent.
 */
const optionalSecret = (description: string) => ({
	private: true,
	description,
	schema: (value: string | undefined) => value?.trim() || undefined
});

export const variables = defineEnvVars({
	CHESSPOS_API_URL: optionalSecret('Base URL of the chesspos-backend API for the server proxy.'),
	CHESSPOS_API_KEY: optionalSecret('Bearer API key used by the chesspos-backend server proxy.'),
	OPENAI_API_KEY: optionalSecret('OpenAI API key.'),
	DEEPSEEK_API_KEY: optionalSecret('DeepSeek API key.'),
	MOONSHOT_API_KEY: optionalSecret('Moonshot AI (Kimi) API key.'),
	ZAI_API_KEY: optionalSecret('Z.AI / Zhipu (GLM) API key.'),
	LLM_API_KEY: optionalSecret('Generic API key for a custom OpenAI-compatible provider.'),
	LLM_BASE_URL: optionalSecret('Base URL that the generic LLM key is allowed to be sent to.'),
	EXPLANATION_API_KEY: optionalSecret('Legacy generic explanation API key.')
});
