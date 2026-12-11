import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { expect, vi } from 'vitest';
import type { UIMessage } from 'ai';
import ChatActivity from '../lib/components/ChatActivity.svelte';
import Markdown from '../lib/components/Markdown.svelte';
import type { ChatPartEntry } from '../lib/llm/chat-parts.js';

function entry(key: string, part: UIMessage['parts'][number]): ChatPartEntry {
	return { key, part };
}

function reasoningEntry(key: string, text: string): ChatPartEntry {
	return entry(key, { type: 'reasoning', id: key, text });
}

function toolEntry(key: string, name: string, output: unknown): ChatPartEntry {
	return entry(key, {
		type: `tool-${name}`,
		toolCallId: key,
		state: 'output-available',
		input: {},
		output
	} as unknown as UIMessage['parts'][number]);
}

const feature = await loadFeature('./chat-performance.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Keep collapsed activity content unmounted', ({ Given, When, Then }) => {
		Given('a collapsed activity group with markdown content', () => {
			cleanup();
			render(ChatActivity, {
				entries: [reasoningEntry('r1', 'Hidden **detail**')]
			});
		});

		Then('the activity content is not rendered', () => {
			expect(screen.queryByText(/Hidden/)).toBeNull();
		});

		When('I open the activity group', async () => {
			await fireEvent.click(screen.getByText('Reasoning'));
		});

		Then('the activity content is rendered', async () => {
			await waitFor(() => expect(screen.getByText(/Hidden/)).toBeTruthy());
		});
	});

	Scenario('Throttle markdown updates while streaming', ({ Given, When, Then }) => {
		let rerender: (props: Record<string, unknown>) => Promise<void>;

		Given('a markdown block streaming the text {string}', (_ctx, text: string) => {
			cleanup();
			vi.useFakeTimers();
			const result = render(Markdown, { text, streaming: true });
			rerender = result.rerender;
			expect(screen.getByText(text)).toBeTruthy();
		});

		When('the streamed text changes to {string}', async (_ctx, text: string) => {
			await rerender({ text, streaming: true });
		});

		Then('the markdown still shows {string}', (_ctx, text: string) => {
			expect(screen.getByText(text)).toBeTruthy();
			expect(screen.queryByText('second')).toBeNull();
		});

		When('the throttle interval elapses', async () => {
			await vi.advanceTimersByTimeAsync(250);
		});

		Then('the markdown shows {string}', (_ctx, text: string) => {
			expect(screen.getByText(text)).toBeTruthy();
		});

		When('the stream finishes with {string}', async (_ctx, text: string) => {
			await rerender({ text, streaming: false });
		});

		Then('the finished markdown shows {string}', (_ctx, text: string) => {
			expect(screen.getByText(text)).toBeTruthy();
			vi.useRealTimers();
		});
	});

	Scenario('Summarise grouped activity', ({ Given, Then }) => {
		Given('an activity group with 2 reasoning steps and 1 engine analysis', () => {
			cleanup();
			render(ChatActivity, {
				entries: [
					reasoningEntry('r1', 'First thought.'),
					reasoningEntry('r2', 'Second thought.'),
					toolEntry('a1', 'analyse_position', 'Engine evaluation')
				]
			});
		});

		Then('the activity summary says {string}', (_ctx, summary: string) => {
			expect(screen.getByText(summary)).toBeTruthy();
		});
	});

	Scenario(
		'Keep an open activity group open when more activity arrives',
		({ Given, When, Then }) => {
			let rerender: ReturnType<typeof render>['rerender'];

			Given('an open activity group with one reasoning step', async () => {
				cleanup();
				const result = render(ChatActivity, {
					entries: [reasoningEntry('r1', 'First thought.')]
				});
				rerender = result.rerender;
				await fireEvent.click(screen.getByText('Reasoning'));
				await waitFor(() => {
					expect(screen.getByTestId<HTMLDetailsElement>('chat-reasoning').open).toBe(true);
				});
			});

			When('another reasoning step is added', async () => {
				await rerender({
					entries: [reasoningEntry('r1', 'First thought.'), reasoningEntry('r2', 'Second thought.')]
				});
			});

			Then('the activity group is still open', () => {
				expect(screen.getByTestId<HTMLDetailsElement>('chat-activity').open).toBe(true);
			});
		}
	);
});
