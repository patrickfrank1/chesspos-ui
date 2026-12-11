import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { getToolName, isToolUIPart, type UIMessage } from 'ai';
import { orderedMessageParts } from '../lib/llm/chat-parts.js';

const feature = await loadFeature('./chat-presentation.feature');

const BOARD_FEN = '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';

function toolPart(name: string, output: unknown): UIMessage['parts'][number] {
	return {
		type: `tool-${name}`,
		toolCallId: `call-${name}`,
		state: 'output-available',
		input: {},
		output
	} as unknown as UIMessage['parts'][number];
}

describeFeature(feature, ({ Scenario }) => {
	let parts: UIMessage['parts'];
	let ordered: UIMessage['parts'];

	Scenario('Put rendered boards after the answer text', ({ Given, When, Then, And }) => {
		Given('a message with reasoning, a board tool call and answer text', () => {
			parts = [
				{ type: 'reasoning', text: 'I should show the key position.' },
				toolPart('render_board', { fen: BOARD_FEN }),
				{ type: 'text', text: 'The board below shows the key position.' }
			];
		});

		When('the message parts are ordered for display', () => {
			ordered = orderedMessageParts(parts);
		});

		Then('the reasoning is first', () => {
			expect(ordered[0]?.type).toBe('reasoning');
		});

		And('the answer text is before the board', () => {
			const textIndex = ordered.findIndex((part) => part.type === 'text');
			const boardIndex = ordered.findIndex(
				(part) => isToolUIPart(part) && getToolName(part) === 'render_board'
			);
			expect(textIndex).toBeGreaterThan(-1);
			expect(boardIndex).toBeGreaterThan(-1);
			expect(textIndex).toBeLessThan(boardIndex);
		});
	});

	Scenario('Keep tool calls before the answer text', ({ Given, When, Then }) => {
		Given('a message with a motif tool call and answer text', () => {
			parts = [
				toolPart('get_motifs', 'Key motif facts'),
				{ type: 'text', text: 'The motif summary is above.' }
			];
		});

		When('the message parts are ordered for display', () => {
			ordered = orderedMessageParts(parts);
		});

		Then('the motif tool call is before the answer text', () => {
			const toolIndex = ordered.findIndex(
				(part) => isToolUIPart(part) && getToolName(part) === 'get_motifs'
			);
			const textIndex = ordered.findIndex((part) => part.type === 'text');
			expect(toolIndex).toBeGreaterThan(-1);
			expect(textIndex).toBeGreaterThan(-1);
			expect(toolIndex).toBeLessThan(textIndex);
		});
	});
});
