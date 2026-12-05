import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { Chess } from 'chess.js';
import { replayPv } from '../lib/engine/pv.js';

const feature = await loadFeature('./principal-variation.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Turn an engine line into moves', ({ Given, When, Then, And }) => {
		let fen = '';
		let moves: string[] = [];
		let text = '';

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, line: string) => {
			moves = line.split(' ');
		});

		When('the line is replayed', () => {
			text = replayPv(fen, moves);
		});

		Then('the moves read {string}', (_ctx, expected: string) => {
			expect(text).toBe(expected);
		});
	});

	Scenario('Replay a line that starts with Black', ({ Given, When, Then, And }) => {
		let fen = '';
		let moves: string[] = [];
		let text = '';

		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		And('the engine line {string}', (_ctx, line: string) => {
			moves = line.split(' ');
		});

		When('the line is replayed', () => {
			text = replayPv(fen, moves);
		});

		Then('the moves read {string}', (_ctx, expected: string) => {
			expect(text).toBe(expected);
		});
	});
});
