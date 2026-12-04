import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import type { Color, PieceSymbol, Square } from 'chess.js';
import { SetupPosition, type CastlingSelection } from '../lib/chess/setup.js';

const feature = await loadFeature('./setup-position.feature');

const COLORS: Record<string, Color> = { white: 'w', black: 'b' };
const PIECES: Record<string, PieceSymbol> = {
	pawn: 'p',
	knight: 'n',
	bishop: 'b',
	rook: 'r',
	queen: 'q',
	king: 'k'
};

function castlingString(castling: CastlingSelection): string {
	const value = `${castling.K ? 'K' : ''}${castling.Q ? 'Q' : ''}${castling.k ? 'k' : ''}${castling.q ? 'q' : ''}`;
	return value || '-';
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Place and remove a piece', ({ Given, When, Then }) => {
		let setup: SetupPosition;

		Given('an empty setup position', () => {
			setup = new SetupPosition();
			setup.clear();
		});

		When(
			'I place a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				setup.place({ color: COLORS[color], type: PIECES[piece] }, square as Square);
			}
		);

		Then(
			'the setup position shows a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				expect(setup.pieceAt(square as Square)).toEqual({
					color: COLORS[color],
					type: PIECES[piece]
				});
			}
		);

		When('I remove the piece on {word}', (_ctx, square: string) => {
			setup.remove(square as Square);
		});

		Then('the setup position shows no piece on {word}', (_ctx, square: string) => {
			expect(setup.pieceAt(square as Square)).toBeUndefined();
		});
	});

	Scenario('Move a piece', ({ Given, When, Then, And }) => {
		let setup: SetupPosition;

		Given('an empty setup position', () => {
			setup = new SetupPosition();
			setup.clear();
		});

		When(
			'I place a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				setup.place({ color: COLORS[color], type: PIECES[piece] }, square as Square);
			}
		);

		And('I move the piece from {word} to {word}', (_ctx, from: string, to: string) => {
			setup.move(from as Square, to as Square);
		});

		Then(
			'the setup position shows a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				expect(setup.pieceAt(square as Square)).toEqual({
					color: COLORS[color],
					type: PIECES[piece]
				});
			}
		);

		And('the setup position shows no piece on {word}', (_ctx, square: string) => {
			expect(setup.pieceAt(square as Square)).toBeUndefined();
		});
	});

	Scenario('Set the side to move', ({ Given, When, Then }) => {
		let setup: SetupPosition;

		Given('an empty setup position', () => {
			setup = new SetupPosition();
			setup.clear();
		});

		When('I set the side to move to {word}', (_ctx, color: string) => {
			setup.setTurn(COLORS[color]);
		});

		Then('the setup position has {word} to move', (_ctx, color: string) => {
			expect(setup.turn).toBe(COLORS[color]);
		});
	});

	Scenario('Set castling rights', ({ Given, When, Then }) => {
		let setup: SetupPosition;

		Given('the starting setup position', () => {
			setup = new SetupPosition();
		});

		When('I keep only the {string} castling rights', (_ctx, rights: string) => {
			setup.setCastling({
				K: rights.includes('K'),
				Q: rights.includes('Q'),
				k: rights.includes('k'),
				q: rights.includes('q')
			});
		});

		Then('the setup position has castling rights {string}', (_ctx, expected: string) => {
			expect(castlingString(setup.castling)).toBe(expected);
		});
	});

	Scenario('Clear and restore the starting position', ({ Given, When, Then }) => {
		let setup: SetupPosition;

		Given('the starting setup position', () => {
			setup = new SetupPosition();
		});

		When('I clear the setup position', () => {
			setup.clear();
		});

		Then('the setup position shows no piece on {word}', (_ctx, square: string) => {
			expect(setup.pieceAt(square as Square)).toBeUndefined();
		});

		When('I restore the starting position', () => {
			setup.startPosition();
		});

		Then(
			'the setup position shows a {word} {word} on {word}',
			(_ctx, color: string, piece: string, square: string) => {
				expect(setup.pieceAt(square as Square)).toEqual({
					color: COLORS[color],
					type: PIECES[piece]
				});
			}
		);
	});

	Scenario('Reject a position without kings', ({ Given, When, Then, And }) => {
		let setup: SetupPosition;
		let validation: ReturnType<SetupPosition['validate']>;

		Given('an empty setup position', () => {
			setup = new SetupPosition();
			setup.clear();
		});

		When('the setup position is validated', () => {
			validation = setup.validate();
		});

		Then('the setup position is invalid', () => {
			expect(validation.valid).toBe(false);
		});

		And('the setup error is {string}', (_ctx, expected: string) => {
			expect(validation.error).toBe(expected);
		});
	});
});
