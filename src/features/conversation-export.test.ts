import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { UIMessage } from 'ai';
import { exportConversationHtml } from '../lib/llm/export-html.js';

const feature = await loadFeature('./conversation-export.feature');

const BOARD_FEN = '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';

function userMessage(text: string): UIMessage {
	return {
		id: 'user-1',
		role: 'user',
		parts: [{ type: 'text', text }]
	};
}

function assistantMessage(parts: UIMessage['parts']): UIMessage {
	return { id: 'assistant-1', role: 'assistant', parts };
}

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
	let messages: UIMessage[] = [];
	let html = '';

	Scenario('Export a conversation as a standalone document', ({ Given, When, Then, And }) => {
		Given('a conversation with a user question and a coach answer', () => {
			messages = [
				userMessage('Explain this position.'),
				assistantMessage([{ type: 'text', text: 'White has a slight space advantage.' }])
			];
		});

		When('the conversation is exported as HTML', () => {
			html = exportConversationHtml(messages, { exportedAt: new Date(0) });
		});

		Then('the HTML is a complete standalone document', () => {
			expect(html.trimStart().startsWith('<!doctype html>')).toBe(true);
			expect(html).toContain('<html');
			expect(html).toContain('<head>');
			expect(html).toContain('<style>');
		});

		And('the HTML contains the user question', () => {
			expect(html).toContain('Explain this position.');
		});

		And('the HTML contains the coach answer', () => {
			expect(html).toContain('White has a slight space advantage.');
		});

		And('the HTML has no external stylesheet or script references', () => {
			expect(html).not.toMatch(/<link\b/i);
			expect(html).not.toMatch(/<script\b/i);
		});
	});

	Scenario('Include reasoning, tools and boards', ({ Given, When, Then, And }) => {
		Given('a conversation with reasoning, a tool result and a rendered board', () => {
			messages = [
				userMessage('Show me the key position.'),
				assistantMessage([
					{ type: 'reasoning', text: 'I should show the key position.' },
					toolPart('virtual_board', 'FEN: ' + BOARD_FEN + '\nLegal moves (SAN): Qd8+'),
					{ type: 'text', text: 'The board below shows the key position.' },
					toolPart('render_board', {
						fen: BOARD_FEN,
						highlights: ['d1'],
						arrows: [{ from: 'd1', to: 'd8' }],
						caption: 'Queen ready to invade'
					})
				])
			];
		});

		When('the conversation is exported as HTML', () => {
			html = exportConversationHtml(messages, { exportedAt: new Date(0) });
		});

		Then('the HTML includes the reasoning as a collapsible frame', () => {
			expect(html).toMatch(/<details[^>]*class="[^"]*reasoning/i);
			expect(html).toContain('<summary>Reasoning</summary>');
			expect(html).toContain('I should show the key position.');
		});

		And('the HTML includes the tool result as a collapsible frame', () => {
			expect(html).toMatch(/<details[^>]*class="[^"]*tool/i);
			expect(html).toContain('<summary>Virtual board</summary>');
			expect(html).toContain('Legal moves (SAN): Qd8+');
		});

		And('the HTML includes an inline board with the FEN {string}', (_ctx, fen: string) => {
			expect(html).toContain(`data-fen="${fen}"`);
			expect(html).toContain('<svg');
		});

		And('the HTML places the board after the answer text', () => {
			const textIndex = html.indexOf('The board below shows the key position.');
			const boardIndex = html.indexOf(`data-fen="${BOARD_FEN}"`);
			expect(textIndex).toBeGreaterThan(-1);
			expect(boardIndex).toBeGreaterThan(-1);
			expect(textIndex).toBeLessThan(boardIndex);
		});
	});

	Scenario('Preface the export with the current position', ({ Given, When, Then, And }) => {
		let position: {
			fen: string;
			moveHistory: string;
			engineSummary: string;
		};

		Given('a conversation with a current position', () => {
			messages = [
				userMessage('What is the plan?'),
				assistantMessage([{ type: 'text', text: 'The plan is Rxd4.' }])
			];
			position = {
				fen: BOARD_FEN,
				moveHistory: '1. e4 e5',
				engineSummary: '+0.34 · depth 20 · e2e4'
			};
		});

		When('the conversation is exported as HTML', () => {
			html = exportConversationHtml(messages, { exportedAt: new Date(0), position });
		});

		Then('the HTML includes the heading {string}', (_ctx, heading: string) => {
			expect(html).toContain(`<h2>${heading}</h2>`);
		});

		And('the HTML includes the current FEN {string}', (_ctx, fen: string) => {
			expect(html).toContain(`data-fen="${fen}"`);
		});

		And('the HTML includes the move history {string}', (_ctx, moves: string) => {
			expect(html).toContain(moves);
		});

		And('the HTML includes the engine summary {string}', (_ctx, summary: string) => {
			expect(html).toContain(summary);
		});
	});

	Scenario('Sanitize markdown', ({ Given, When, Then }) => {
		Given('a conversation with a script element in the answer', () => {
			messages = [
				userMessage('Is this safe?'),
				assistantMessage([{ type: 'text', text: 'Safe text <script>alert(1)</script>' }])
			];
		});

		When('the conversation is exported as HTML', () => {
			html = exportConversationHtml(messages, { exportedAt: new Date(0) });
		});

		Then('the exported HTML does not contain a script element', () => {
			expect(html).not.toContain('<script');
		});
	});
});
