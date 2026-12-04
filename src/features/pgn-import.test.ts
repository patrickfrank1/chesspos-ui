import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { expect } from 'vitest';
import { parsePgn, type PgnParseResult } from '../lib/chess/pgn.js';

const feature = await loadFeature('./pgn-import.feature');

const COLORS: Record<string, Color> = { white: 'w', black: 'b' };
const PIECES: Record<string, PieceSymbol> = {
	pawn: 'p',
	knight: 'n',
	bishop: 'b',
	rook: 'r',
	queen: 'q',
	king: 'k'
};

function finalChess(result: PgnParseResult): Chess {
	if (!result.ok) throw new Error('Expected a parsed PGN');
	const { moves, startFen } = result.game;
	const last = moves[moves.length - 1];
	return new Chess(last?.fen ?? startFen);
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Load the main line', ({ Given, When, Then, And }) => {
		let text = '';
		let result: PgnParseResult;

		Given('the PGN {string}', (_ctx, pgn: string) => {
			text = pgn;
		});

		When('the PGN is parsed', () => {
			result = parsePgn(text);
		});

		Then('the PGN starts from the starting position', () => {
			expect(result.ok && result.game.startFen).toBe(new Chess().fen());
		});

		And('the PGN moves are {string}', (_ctx, moves: string) => {
			expect(result.ok && result.game.moves.map((move) => move.san)).toEqual(moves.split(' '));
		});

		And(
			'the final PGN position has a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				expect(finalChess(result).get(square as Square)).toEqual({
					color: COLORS[color],
					type: PIECES[piece]
				});
			}
		);
	});

	Scenario('Load only the first game', ({ Given, When, Then, And }) => {
		let text = '';
		let result: PgnParseResult;

		Given('the PGN:', (_ctx, pgn: string) => {
			text = pgn;
		});

		When('the PGN is parsed', () => {
			result = parsePgn(text);
		});

		Then('the PGN moves are {string}', (_ctx, moves: string) => {
			expect(result.ok && result.game.moves.map((move) => move.san)).toEqual(moves.split(' '));
		});

		And(
			'the final PGN position has a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				expect(finalChess(result).get(square as Square)).toEqual({
					color: COLORS[color],
					type: PIECES[piece]
				});
			}
		);

		And(
			'the final PGN position does not have a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				const found = finalChess(result).get(square as Square);
				const expected = { color: COLORS[color], type: PIECES[piece] };
				expect(found).not.toEqual(expected);
			}
		);
	});

	Scenario('Reject an invalid PGN', ({ Given, When, Then, And }) => {
		let text = '';
		let result: PgnParseResult;

		Given('the PGN {string}', (_ctx, pgn: string) => {
			text = pgn;
		});

		When('the PGN is parsed', () => {
			result = parsePgn(text);
		});

		Then('the PGN import fails', () => {
			expect(result.ok).toBe(false);
		});

		And('the PGN error is {string}', (_ctx, expected: string) => {
			expect(result.ok ? '' : result.error).toBe(expected);
		});
	});
});
