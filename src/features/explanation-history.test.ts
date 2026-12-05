import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { ExplanationChat } from '../lib/llm/chat.svelte.js';

const feature = await loadFeature('./explanation-history.feature');

describeFeature(feature, ({ Scenario }) => {
	let chat: ExplanationChat;

	Scenario('Remember distinct positions', ({ Given, When, Then, And }) => {
		Given('an explanation chat', () => {
			chat = new ExplanationChat(() => Promise.resolve(null));
		});

		When(
			'positions {string} and {string} are remembered',
			(_ctx, first: string, second: string) => {
				chat.rememberPosition(first, 'moves');
				chat.rememberPosition(second, 'moves');
			}
		);

		Then('the history has {int} entries', (_ctx, count: number) => {
			expect(chat.positionHistory).toHaveLength(count);
		});

		And('the last history position is {string}', (_ctx, fen: string) => {
			expect(chat.positionHistory.at(-1)?.fen).toBe(fen);
		});
	});

	Scenario('Collapse a repeated position', ({ Given, When, Then }) => {
		Given('an explanation chat', () => {
			chat = new ExplanationChat(() => Promise.resolve(null));
		});

		When(
			'positions {string} and {string} are remembered',
			(_ctx, first: string, second: string) => {
				chat.rememberPosition(first, 'moves');
				chat.rememberPosition(second, 'moves');
			}
		);

		Then('the history has one entry', () => {
			expect(chat.positionHistory).toHaveLength(1);
		});
	});

	Scenario('Reset clears the history', ({ Given, When, And, Then }) => {
		Given('an explanation chat', () => {
			chat = new ExplanationChat(() => Promise.resolve(null));
		});

		When(
			'positions {string} and {string} are remembered',
			(_ctx, first: string, second: string) => {
				chat.rememberPosition(first, 'moves');
				chat.rememberPosition(second, 'moves');
			}
		);

		And('the explanation chat is reset', () => {
			chat.reset();
		});

		Then('the history is empty', () => {
			expect(chat.positionHistory).toHaveLength(0);
		});
	});
});
