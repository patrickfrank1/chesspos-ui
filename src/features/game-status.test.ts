import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { Chess } from 'chess.js';
import { expect } from 'vitest';
import { describeStatus } from '../lib/chess/status';

const feature = await loadFeature('./game-status.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Show the side to move at the start', ({ Given, When, Then }) => {
		let chess: Chess;
		let status = '';

		Given('a game from the starting position', () => {
			chess = new Chess();
		});

		When('the game status is described', () => {
			status = describeStatus(chess);
		});

		Then('the status is {string}', (_ctx, expected: string) => {
			expect(status).toBe(expected);
		});
	});

	Scenario('Show the side to move after a move', ({ Given, When, Then, And }) => {
		let chess: Chess;
		let status = '';

		Given('a game from the starting position', () => {
			chess = new Chess();
		});

		When('the move {string} is played', (_ctx, move: string) => {
			chess.move(move);
		});

		And('the game status is described', () => {
			status = describeStatus(chess);
		});

		Then('the status is {string}', (_ctx, expected: string) => {
			expect(status).toBe(expected);
		});
	});

	Scenario('Show check', ({ Given, When, Then }) => {
		let chess: Chess;
		let status = '';

		Given('a game from the FEN {string}', (_ctx, fen: string) => {
			chess = new Chess(fen);
		});

		When('the game status is described', () => {
			status = describeStatus(chess);
		});

		Then('the status is {string}', (_ctx, expected: string) => {
			expect(status).toBe(expected);
		});
	});

	Scenario('Show checkmate', ({ Given, When, Then }) => {
		let chess: Chess;
		let status = '';

		Given('a game from the FEN {string}', (_ctx, fen: string) => {
			chess = new Chess(fen);
		});

		When('the game status is described', () => {
			status = describeStatus(chess);
		});

		Then('the status is {string}', (_ctx, expected: string) => {
			expect(status).toBe(expected);
		});
	});

	Scenario('Show stalemate', ({ Given, When, Then }) => {
		let chess: Chess;
		let status = '';

		Given('a game from the FEN {string}', (_ctx, fen: string) => {
			chess = new Chess(fen);
		});

		When('the game status is described', () => {
			status = describeStatus(chess);
		});

		Then('the status is {string}', (_ctx, expected: string) => {
			expect(status).toBe(expected);
		});
	});
});
