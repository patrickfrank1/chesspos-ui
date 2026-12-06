import {
	convertToModelMessages,
	createUIMessageStreamResponse,
	streamText,
	toUIMessageStream,
	type UIMessage
} from 'ai';
import {
	DEEPSEEK_API_KEY,
	EXPLANATION_API_KEY,
	LLM_API_KEY,
	LLM_BASE_URL,
	MOONSHOT_API_KEY,
	OPENAI_API_KEY,
	ZAI_API_KEY
} from '$app/env/private';
import { createLanguageModel, resolveApiKey } from '#lib/llm/model.js';
import { CHESS_TOOLS } from '#lib/llm/chess-tools.js';
import type { ChatRequestBody } from '#lib/llm/transport.js';
import { isLlmProviderId } from '#lib/llm/providers.js';

const ENV = {
	OPENAI_API_KEY,
	DEEPSEEK_API_KEY,
	MOONSHOT_API_KEY,
	ZAI_API_KEY,
	LLM_API_KEY,
	LLM_BASE_URL,
	EXPLANATION_API_KEY
};

interface RequestBody extends Partial<ChatRequestBody> {
	messages?: UIMessage[];
}

function badRequest(message: string): Response {
	return new Response(message, { status: 400 });
}

export async function POST({ request }: { request: Request }): Promise<Response> {
	let body: RequestBody;
	try {
		body = (await request.json()) as RequestBody;
	} catch {
		return badRequest('The chat request body was not valid JSON.');
	}

	if (!Array.isArray(body.messages) || body.messages.length === 0) {
		return badRequest('The chat request did not contain any messages.');
	}
	if (body.messages.length > 200) {
		return badRequest('The chat history is too long. Reset the chat and try again.');
	}
	if (!body.config || !isLlmProviderId(body.config.provider)) {
		return badRequest('The LLM provider configuration is missing or invalid.');
	}

	const model = typeof body.config.model === 'string' ? body.config.model.trim() : '';
	if (!model) return badRequest('Choose a model in the LLM settings.');
	if (body.config.baseUrl !== undefined && typeof body.config.baseUrl !== 'string') {
		return badRequest('The base URL must be a string.');
	}
	if (body.config.baseUrl && !/^https?:\/\//i.test(body.config.baseUrl)) {
		return badRequest('The base URL must start with http:// or https://.');
	}
	if (typeof body.system !== 'string' || body.system.trim().length === 0) {
		return badRequest('The system prompt is empty.');
	}

	const apiKey = resolveApiKey({
		userKey: body.apiKey,
		provider: body.config.provider,
		baseUrl: body.config.baseUrl,
		env: ENV
	});
	if (!apiKey) {
		return badRequest(
			'No API key is available. Enter one in the LLM settings or configure the provider environment variable.'
		);
	}

	try {
		const languageModel = await createLanguageModel({
			provider: body.config.provider,
			model,
			baseUrl: body.config.baseUrl,
			apiKey
		});
		const result = streamText({
			model: languageModel,
			system: body.system,
			messages: await convertToModelMessages(body.messages),
			tools: CHESS_TOOLS,
			...(body.config.provider === 'deepseek' ? {} : { temperature: 0.2 })
		});

		return createUIMessageStreamResponse({
			stream: toUIMessageStream({
				stream: result.stream,
				tools: CHESS_TOOLS,
				originalMessages: body.messages,
				sendReasoning: true,
				onError: (error) =>
					error instanceof Error ? error.message : 'The language model request failed.'
			})
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : 'The language model request failed.';
		return new Response(message, { status: 502 });
	}
}
