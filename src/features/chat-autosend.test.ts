import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { UIMessage } from 'ai';
import { lastAssistantMessageNeedsToolResult } from '../lib/llm/chat-autosend.js';

const feature = await loadFeature('./chat-autosend.feature');

function assistant(parts: UIMessage['parts']): UIMessage[] {
	return [{ id: 'assistant-1', role: 'assistant', parts }];
}

function completedTool(): UIMessage['parts'][number] {
	return {
		type: 'tool-get_motifs',
		toolCallId: 'call-1',
		state: 'output-available',
		input: {},
		output: 'Key motif facts'
	} as unknown as UIMessage['parts'][number];
}

describeFeature(feature, ({ Scenario }) => {
	let messages: UIMessage[] = [];
	let shouldSend = false;

	Scenario('Continue while the last part is a completed tool call', ({ Given, When, Then }) => {
		Given('an assistant message whose last part is a completed tool call', () => {
			messages = assistant([{ type: 'reasoning', text: 'I need motifs.' }, completedTool()]);
		});

		When('the chat decides whether to send automatically', () => {
			shouldSend = lastAssistantMessageNeedsToolResult(messages);
		});

		Then('the chat should send automatically', () => {
			expect(shouldSend).toBe(true);
		});
	});

	Scenario('Stop after the assistant writes an answer', ({ Given, When, Then }) => {
		Given('an assistant message with a completed tool call followed by answer text', () => {
			messages = assistant([
				completedTool(),
				{ type: 'text', text: 'The motif summary is above.', state: 'done' }
			]);
		});

		When('the chat decides whether to send automatically', () => {
			shouldSend = lastAssistantMessageNeedsToolResult(messages);
		});

		Then('the chat should not send automatically', () => {
			expect(shouldSend).toBe(false);
		});
	});

	Scenario('Stop after the tool call fails', ({ Given, When, Then }) => {
		Given('an assistant message whose last part is a failed tool call', () => {
			messages = assistant([
				{
					type: 'tool-get_motifs',
					toolCallId: 'call-1',
					state: 'output-error',
					input: {},
					errorText: 'The tool failed.'
				} as unknown as UIMessage['parts'][number]
			]);
		});

		When('the chat decides whether to send automatically', () => {
			shouldSend = lastAssistantMessageNeedsToolResult(messages);
		});

		Then('the chat should send automatically', () => {
			expect(shouldSend).toBe(true);
		});
	});
});
