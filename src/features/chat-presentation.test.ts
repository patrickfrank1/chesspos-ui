import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { getToolName, isToolUIPart, type UIMessage } from 'ai';
import { displayMessageSegments, orderedMessageParts } from '../lib/llm/chat-parts.js';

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
	let segments: ReturnType<typeof displayMessageSegments>;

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

	Scenario('Group consecutive activity', ({ Given, When, Then, And }) => {
		Given('a message with reasoning, a tool call and answer text', () => {
			parts = [
				{ type: 'reasoning', id: 'r1', text: 'I need the engine.' },
				toolPart('analyse_position', 'Engine evaluation'),
				{ type: 'text', text: 'The engine likes this position.' }
			];
		});

		When('the message is split into display segments', () => {
			segments = displayMessageSegments(parts);
		});

		Then('the first segment is an activity group with 2 entries', () => {
			const first = segments[0];
			expect(first?.kind).toBe('activity');
			if (first?.kind === 'activity') {
				expect(first.entries).toHaveLength(2);
			}
		});

		And('the answer text follows the activity group', () => {
			expect(segments[1]?.kind).toBe('text');
		});
	});

	Scenario('Start a new activity group after answer text', ({ Given, When, Then }) => {
		Given('a message with reasoning, answer text and more reasoning', () => {
			parts = [
				{ type: 'reasoning', id: 'r1', text: 'First thought.' },
				{ type: 'text', text: 'An answer.' },
				{ type: 'reasoning', id: 'r2', text: 'Second thought.' }
			];
		});

		When('the message is split into display segments', () => {
			segments = displayMessageSegments(parts);
		});

		Then('there are 2 activity groups', () => {
			expect(segments.filter((segment) => segment.kind === 'activity')).toHaveLength(2);
		});
	});

	Scenario('Keep stable keys across streaming snapshots', ({ Given, When, Then }) => {
		let firstSnapshot: UIMessage['parts'];
		let secondSnapshot: UIMessage['parts'];
		let firstKeys: string[] = [];
		let secondKeys: string[] = [];

		const snapshot = (): UIMessage['parts'] => [
			{ type: 'reasoning', id: 'r1', text: 'Think.' },
			toolPart('get_motifs', 'Key motif facts'),
			{ type: 'text', text: 'Answer.' }
		];

		Given('two snapshots of a message with reasoning, a tool call and text', () => {
			firstSnapshot = snapshot();
			secondSnapshot = snapshot();
		});

		When('both snapshots are split into display segments', () => {
			firstKeys = displayMessageSegments(firstSnapshot).map((segment) => segment.key);
			secondKeys = displayMessageSegments(secondSnapshot).map((segment) => segment.key);
		});

		Then('the segment keys are identical', () => {
			expect(secondKeys).toEqual(firstKeys);
		});
	});

	Scenario('Keep keys unique when reasoning ids repeat', ({ Given, When, Then }) => {
		Given('a message with two reasoning parts sharing an id', () => {
			parts = [
				{ type: 'reasoning', id: 'same-id', text: 'First thought.' },
				{ type: 'reasoning', id: 'same-id', text: 'Second thought.' },
				{ type: 'text', text: 'Answer.' }
			];
		});

		When('the message is split into display segments', () => {
			segments = displayMessageSegments(parts);
		});

		Then('the activity entry keys are unique', () => {
			const activity = segments.find((segment) => segment.kind === 'activity');
			expect(activity?.kind).toBe('activity');
			if (activity?.kind === 'activity') {
				const keys = activity.entries.map((entry) => entry.key);
				expect(new Set(keys).size).toBe(keys.length);
			}
		});
	});
});
