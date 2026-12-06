import {
	convertToModelMessages,
	DefaultChatTransport,
	streamText,
	toUIMessageStream,
	type ChatTransport,
	type UIMessage
} from 'ai';
import { CHESS_TOOLS } from './chess-tools.js';
import { createLanguageModel } from './model.js';
import type { LlmProviderId } from './providers.js';

export interface ChatRequestConfig {
	provider: LlmProviderId;
	model: string;
	baseUrl?: string;
}

export interface ChatRequestBody {
	config: ChatRequestConfig;
	apiKey?: string;
	system: string;
}

/** The server route is unavailable; try the direct browser transport. */
export class ServerUnavailableError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ServerUnavailableError';
	}
}

type SendOptions = Parameters<ChatTransport<UIMessage>['sendMessages']>[0];
type ReconnectOptions = Parameters<ChatTransport<UIMessage>['reconnectToStream']>[0];

/**
 * Calls the provider directly from the browser. This is the fallback for
 * static deployments where the `/api/chat` proxy is not available. The user
 * must supply their own key; environment keys stay on the server.
 */
export class DirectModelChatTransport implements ChatTransport<UIMessage> {
	async sendMessages(options: SendOptions): Promise<ReadableStream> {
		const body = options.body as ChatRequestBody | undefined;
		if (!body?.config) throw new Error('The LLM configuration is missing.');
		if (!body.apiKey) {
			throw new Error('Browser fallback needs an API key in the LLM settings.');
		}

		const model = await createLanguageModel({ ...body.config, apiKey: body.apiKey });
		const result = streamText({
			model,
			system: body.system,
			messages: await convertToModelMessages(options.messages),
			tools: CHESS_TOOLS,
			...(body.config.provider === 'deepseek' ? {} : { temperature: 0.2 }),
			abortSignal: options.abortSignal
		});
		return toUIMessageStream({
			stream: result.stream,
			tools: CHESS_TOOLS,
			originalMessages: options.messages,
			sendReasoning: true,
			onError: (error) => (error instanceof Error ? error.message : 'The LLM request failed.')
		});
	}

	reconnectToStream(): Promise<null> {
		return Promise.resolve(null);
	}
}

export interface ResilientChatTransportOptions {
	api?: string;
	server?: ChatTransport<UIMessage>;
	direct?: ChatTransport<UIMessage>;
	fetch?: typeof fetch;
	onFallback?: (message: string) => void;
}

function isServerStream(response: Response): boolean {
	const contentType = response.headers.get('content-type') ?? '';
	return (
		contentType.includes('text/event-stream') ||
		response.headers.has('x-vercel-ai-ui-message-stream')
	);
}

/**
 * Prefers the SvelteKit proxy and falls back to a direct provider call when the
 * route is missing. A static host often returns a 404 or an HTML page for
 * `/api/chat`; both are treated as "no proxy" rather than as provider errors.
 */
export class ResilientChatTransport implements ChatTransport<UIMessage> {
	private readonly server: ChatTransport<UIMessage>;
	private readonly direct: ChatTransport<UIMessage>;
	private readonly onFallback?: (message: string) => void;

	constructor(options: ResilientChatTransportOptions = {}) {
		const baseFetch = options.fetch ?? globalThis.fetch;
		this.server =
			options.server ??
			new DefaultChatTransport<UIMessage>({
				api: options.api ?? '/api/chat',
				fetch: async (input, init) => {
					let response: Response;
					try {
						response = await baseFetch(input, init);
					} catch (error) {
						throw new ServerUnavailableError(
							error instanceof Error ? error.message : 'The chat server is unavailable.'
						);
					}

					if (response.status === 404 || response.status === 405 || response.status === 501) {
						throw new ServerUnavailableError(`The chat server returned ${response.status}.`);
					}
					if (response.ok && !isServerStream(response)) {
						throw new ServerUnavailableError('The chat server did not return a stream.');
					}
					return response;
				}
			});
		this.direct = options.direct ?? new DirectModelChatTransport();
		this.onFallback = options.onFallback;
	}

	async sendMessages(options: SendOptions): Promise<ReadableStream> {
		try {
			return await this.server.sendMessages(options);
		} catch (error) {
			if (!(error instanceof ServerUnavailableError)) throw error;
			this.onFallback?.(error.message);
			return this.direct.sendMessages(options);
		}
	}

	async reconnectToStream(options: ReconnectOptions): Promise<ReadableStream | null> {
		try {
			return await this.server.reconnectToStream(options);
		} catch (error) {
			if (!(error instanceof ServerUnavailableError)) throw error;
			return this.direct.reconnectToStream(options);
		}
	}

	close(): void {
		this.server.close?.();
		this.direct.close?.();
	}
}
