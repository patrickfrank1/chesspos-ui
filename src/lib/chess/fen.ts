import { Chess } from 'chess.js';

/** Returns true when the FEN describes a legal chess position. */
export function isValidFen(fen: string): boolean {
	try {
		new Chess(fen);
		return true;
	} catch {
		return false;
	}
}
