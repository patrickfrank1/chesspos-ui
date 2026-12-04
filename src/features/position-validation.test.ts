import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { isValidFen } from '../lib/chess/fen';

const feature = await loadFeature('./position-validation.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Accept the starting position', ({ Given, When, Then }) => {
		let fen = '';
		let valid = false;

		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the position is validated', () => {
			valid = isValidFen(fen);
		});

		Then('the position is valid', () => {
			expect(valid).toBe(true);
		});
	});

	Scenario('Reject a malformed FEN', ({ Given, When, Then }) => {
		let fen = '';
		let valid = true;

		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the position is validated', () => {
			valid = isValidFen(fen);
		});

		Then('the position is invalid', () => {
			expect(valid).toBe(false);
		});
	});
});
