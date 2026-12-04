import { Chess, type Color, type Piece, type Square } from 'chess.js';
import { validateFenPosition, type FenValidation } from './fen.js';
import type { SetupPiece } from './types.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export interface CastlingSelection {
	K: boolean;
	Q: boolean;
	k: boolean;
	q: boolean;
}

/**
 * A mutable position used by setup mode. Pieces can be placed, moved or
 * removed without worrying about move legality; the finished position is
 * validated before play starts.
 */
export class SetupPosition {
	#chess: Chess;

	constructor(fen: string = START_FEN) {
		this.#chess = new Chess(fen);
	}

	get fen(): string {
		return this.#chess.fen();
	}

	get turn(): Color {
		return this.#chess.turn();
	}

	get castling(): CastlingSelection {
		const white = this.#chess.getCastlingRights('w');
		const black = this.#chess.getCastlingRights('b');
		return { K: white.k, Q: white.q, k: black.k, q: black.q };
	}

	pieceAt(square: Square): Piece | undefined {
		return this.#chess.get(square);
	}

	load(fen: string): void {
		this.#chess.load(fen);
	}

	place(piece: SetupPiece, square: Square): void {
		this.#chess.remove(square);
		this.#chess.put(piece, square);
	}

	move(from: Square, to: Square): void {
		const piece = this.#chess.remove(from);
		if (!piece) return;

		this.#chess.remove(to);
		this.#chess.put(piece, to);
	}

	remove(square: Square): void {
		this.#chess.remove(square);
	}

	setTurn(turn: Color): void {
		this.#chess.setTurn(turn);
	}

	setCastling(castling: CastlingSelection): void {
		this.#chess.setCastlingRights('w', { k: castling.K, q: castling.Q });
		this.#chess.setCastlingRights('b', { k: castling.k, q: castling.q });
	}

	clear(): void {
		this.#chess.clear();
	}

	startPosition(): void {
		this.#chess.load(START_FEN);
	}

	validate(): FenValidation {
		return validateFenPosition(this.fen);
	}
}
