import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { MAX_TOOL_CALLS_PER_TURN, applyToolBudgetWarning } from '../lib/llm/tool-budget.js';

const feature = await loadFeature('./tool-budget.feature');

describeFeature(feature, ({ Scenario }) => {
	let callsUsed = 0;
	let result: unknown;

	Scenario('Do not warn early', ({ Given, When, Then }) => {
		Given('{int} tool calls have been used', (_ctx, count: number) => {
			callsUsed = count;
		});

		When('the text tool result {string} is delivered', (_ctx, text: string) => {
			result = applyToolBudgetWarning(text, callsUsed);
		});

		Then('the result has no tool budget warning', () => {
			expect(result).toBe('Analysis');
		});
	});

	Scenario('Warn when two calls remain', ({ Given, When, Then, And }) => {
		Given('{int} tool calls have been used', (_ctx, count: number) => {
			callsUsed = count;
		});

		When('the text tool result {string} is delivered', (_ctx, text: string) => {
			result = applyToolBudgetWarning(text, callsUsed);
		});

		Then('the result contains {string}', (_ctx, text: string) => {
			expect(result).toBeTypeOf('string');
			expect(result as string).toContain(text);
		});

		And('the warning says {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});
	});

	Scenario('Warn when one call remains', ({ Given, When, Then }) => {
		Given('{int} tool calls have been used', (_ctx, count: number) => {
			callsUsed = count;
		});

		When('the text tool result {string} is delivered', (_ctx, text: string) => {
			result = applyToolBudgetWarning(text, callsUsed);
		});

		Then('the warning says {string}', (_ctx, text: string) => {
			expect(result as string).toContain(text);
		});
	});

	Scenario('Preserve structured tool output', ({ Given, When, Then }) => {
		Given('{int} tool calls have been used', (_ctx, count: number) => {
			callsUsed = count;
			expect(count).toBe(MAX_TOOL_CALLS_PER_TURN);
		});

		When('a structured tool result is delivered', () => {
			result = applyToolBudgetWarning({ rendered: true }, callsUsed);
		});

		Then('the structured result has a tool budget warning', () => {
			expect(result).toMatchObject({ rendered: true });
			expect((result as { warning?: string }).warning).toContain('Tool budget');
		});
	});
});
