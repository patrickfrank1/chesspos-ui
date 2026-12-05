import { Chat } from '@ai-sdk/svelte';
import { lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import type { HistoricalPosition } from './context.js';
import { ResilientChatTransport } from './transport.js';

export type ToolExecutor = (name: string, input: unknown) => Promise<unknown>;

/**
 * Owns the chat instance for the Explanations tab. Keeping it outside the tab
 * content lets a conversation survive tab switches while remaining entirely
 * in memory; a reload loses it.
 */
export class ExplanationChat {
	readonly chat: Chat;
	fallbackMode = $state(false);
	positionHistory = $state<HistoricalPosition[]>([]);
	private readonly executeTool: ToolExecutor;

	constructor(executeTool: ToolExecutor) {
		this.executeTool = executeTool;
		const transport = new ResilientChatTransport({
			onFallback: () => {
				this.fallbackMode = true;
			}
		});

		this.chat = new Chat({
			transport,
			sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
			onToolCall: async ({ toolCall }) => {
				if (toolCall.dynamic) return;

				try {
					const output = await this.executeTool(toolCall.toolName, toolCall.input);
					this.chat.addToolOutput({
						tool: toolCall.toolName,
						toolCallId: toolCall.toolCallId,
						output
					});
				} catch (error) {
					this.chat.addToolOutput({
						tool: toolCall.toolName,
						toolCallId: toolCall.toolCallId,
						state: 'output-error',
						errorText: error instanceof Error ? error.message : 'The tool failed.'
					});
				}
			}
		});
	}

	rememberPosition(fen: string, moveHistory: string): void {
		if (this.positionHistory.at(-1)?.fen === fen) return;
		this.positionHistory = [...this.positionHistory, { fen, moveHistory }].slice(-6);
	}

	reset(): void {
		this.chat.messages = [];
		this.chat.clearError();
		this.fallbackMode = false;
		this.positionHistory = [];
	}
}
