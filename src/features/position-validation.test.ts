import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { validateFenPosition, type FenValidation } from '../lib/chess/fen';

const feature = await loadFeature('./position-validation.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Accept the starting position', ({ Given, When, Then, And }) => {
		let fen = '';
		let result: FenValidation;

		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the position is validated', () => {
			result = validateFenPosition(fen);
		});

		Then('the position is valid', () => {
			expect(result.valid).toBe(true);
		});

		And('there is no validation error', () => {
			expect(result.error).toBeUndefined();
		});
	});

	Scenario('Reject a malformed FEN', ({ Given, When, Then, And }) => {
		let fen = '';
		let result: FenValidation;

		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the position is validated', () => {
			result = validateFenPosition(fen);
		});

		Then('the position is invalid', () => {
			expect(result.valid).toBe(false);
		});

		And('the validation error is {string}', (_ctx, expected: string) => {
			expect(result.error).toBe(expected);
		});
	});
});
