import type { Chess } from 'chess.js';

const SIDES = {
	w: 'White',
	b: 'Black'
} as const;

/** A short human-readable description of the current game state. */
export function describeStatus(chess: Chess): string {
	if (chess.isCheckmate()) {
		const winner = chess.turn() === 'w' ? SIDES.b : SIDES.w;
		return `Checkmate — ${winner} wins`;
	}
	if (chess.isStalemate()) return 'Stalemate';
	if (chess.isInsufficientMaterial()) return 'Draw — insufficient material';
	if (chess.isThreefoldRepetition()) return 'Draw — threefold repetition';
	if (chess.isDraw()) return 'Draw';

	const side = SIDES[chess.turn()];
	return chess.isCheck() ? `${side} to move — check` : `${side} to move`;
}
