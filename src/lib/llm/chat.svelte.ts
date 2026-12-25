import { Chat } from '@ai-sdk/svelte';
import { lastAssistantMessageNeedsToolResult } from './chat-autosend.js';
import type { HistoricalPosition } from './context.js';
import { MAX_TOOL_CALLS_PER_TURN, applyToolBudgetWarning } from './tool-budget.js';
import { ResilientChatTransport } from './transport.js';
import type { AnalysisSettingsRequest } from './settings-request.js';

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
	toolLimitReached = $state(false);
	settingsRequest = $state<AnalysisSettingsRequest | null>(null);
	private readonly executeTool: ToolExecutor;
	private readonly stopTools?: () => void;
	private toolCallsThisTurn = 0;
	private stopped = false;

	constructor(executeTool: ToolExecutor, stopTools?: () => void) {
		this.executeTool = executeTool;
		this.stopTools = stopTools;
		const transport = new ResilientChatTransport({
			onFallback: () => {
				this.fallbackMode = true;
			}
		});

		this.chat = new Chat({
			transport,
			sendAutomaticallyWhen: ({ messages }) => {
				if (this.toolLimitReached || this.stopped) return false;
				return lastAssistantMessageNeedsToolResult(messages);
			},
			onToolCall: async ({ toolCall }) => {
				if (toolCall.dynamic) return;

				this.toolCallsThisTurn += 1;
				if (this.toolCallsThisTurn > MAX_TOOL_CALLS_PER_TURN) {
					this.toolLimitReached = true;
					this.chat.addToolOutput({
						tool: toolCall.toolName,
						toolCallId: toolCall.toolCallId,
						state: 'output-error',
						errorText: `Tool-call limit of ${MAX_TOOL_CALLS_PER_TURN} reached for this message. Answer with the evidence already provided.`
					});
					return;
				}

				try {
					const output = applyToolBudgetWarning(
						await this.executeTool(toolCall.toolName, toolCall.input),
						this.toolCallsThisTurn
					);
					if (this.stopped) return;
					this.chat.addToolOutput({
						tool: toolCall.toolName,
						toolCallId: toolCall.toolCallId,
						output
					});
				} catch (error) {
					if (this.stopped) return;
					const message = error instanceof Error ? error.message : 'The tool failed.';
					this.chat.addToolOutput({
						tool: toolCall.toolName,
						toolCallId: toolCall.toolCallId,
						state: 'output-error',
						errorText: applyToolBudgetWarning(message, this.toolCallsThisTurn) as string
					});
				}
			}
		});
	}

	beginTurn(): void {
		this.toolCallsThisTurn = 0;
		this.toolLimitReached = false;
		this.stopped = false;
	}

	rememberPosition(fen: string, moveHistory: string): void {
		if (this.positionHistory.at(-1)?.fen === fen) return;
		this.positionHistory = [...this.positionHistory, { fen, moveHistory }].slice(-6);
	}

	requestAnalysisSettings(request: Omit<AnalysisSettingsRequest, 'id' | 'createdAt'>): void {
		this.settingsRequest = {
			...request,
			id: `settings-request-${Date.now()}`,
			createdAt: Date.now()
		};
	}

	dismissSettingsRequest(): void {
		this.settingsRequest = null;
	}

	stop(): void {
		this.stopped = true;
		this.stopTools?.();
		void this.chat.stop();
	}

	reset(): void {
		this.stopped = true;
		this.stopTools?.();
		this.chat.messages = [];
		this.chat.clearError();
		this.fallbackMode = false;
		this.toolCallsThisTurn = 0;
		this.toolLimitReached = false;
		this.positionHistory = [];
		this.settingsRequest = null;
	}
}
