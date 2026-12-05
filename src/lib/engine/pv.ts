import { Chess, type Square } from 'chess.js';

/**
 * Replays a UCI principal variation from a position and returns it as
 * numbered SAN, for example `1. e4 e5 2. Nf3`. Unknown or illegal moves end
 * the line where they occur.
 */
export function replayPv(fen: string, uciMoves: string[]): string {
	const chess = new Chess(fen);
	const parts: string[] = [];

	let side = chess.turn();
	let fullmove = Number(fen.split(' ')[5]) || 1;

	for (const uci of uciMoves) {
		const from = uci.slice(0, 2) as Square;
		const to = uci.slice(2, 4) as Square;
		const promotion = uci.length > 4 ? uci[4] : undefined;

		let san: string;
		try {
			san = chess.move({ from, to, promotion }).san;
		} catch {
			break;
		}

		if (side === 'w') parts.push(`${fullmove}.`);
		else if (parts.length === 0) parts.push(`${fullmove}...`);

		parts.push(san);

		side = chess.turn();
		if (side === 'w') fullmove += 1;
	}

	return parts.join(' ');
}
