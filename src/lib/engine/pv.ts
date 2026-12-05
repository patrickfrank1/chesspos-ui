import { Chess, type Square } from 'chess.js';

export interface PvMove {
	from: string;
	to: string;
	promotion?: string;
	san: string;
	fen: string;
	uci: string;
}

export interface PvMoveToken {
	kind: 'move';
	key: string;
	text: string;
	san: string;
	from: string;
	to: string;
	promotion?: string;
	uci: string;
	index: number;
	spaceBefore: boolean;
}

export interface PvTextToken {
	kind: 'text';
	key: string;
	text: string;
	spaceBefore: boolean;
}

export type PvToken = PvMoveToken | PvTextToken;

/**
 * Replays a UCI principal variation from a position and returns each move with
 * its SAN and the resulting FEN. Unknown or illegal moves end the line where
 * they occur.
 */
export function replayPvMoves(fen: string, uciMoves: string[]): PvMove[] {
	const chess = new Chess(fen);
	const moves: PvMove[] = [];

	for (const uci of uciMoves) {
		const from = uci.slice(0, 2) as Square;
		const to = uci.slice(2, 4) as Square;
		const promotion = uci.length > 4 ? uci[4] : undefined;

		try {
			const move = chess.move({ from, to, promotion });
			moves.push({
				from: move.from,
				to: move.to,
				promotion: move.promotion,
				san: move.san,
				fen: chess.fen(),
				uci
			});
		} catch {
			break;
		}
	}

	return moves;
}

/**
 * Turns a UCI line into numbers and moves, so the analysis panel can render
 * every move as its own control while the text still reads as PGN.
 */
export function tokenizePv(fen: string, uciMoves: string[]): PvToken[] {
	const tokens: PvToken[] = [];
	const moves = replayPvMoves(fen, uciMoves);

	let side = new Chess(fen).turn();
	let fullmove = Number(fen.split(' ')[5]) || 1;

	const spaceBefore = () => tokens.length > 0;

	for (const [index, move] of moves.entries()) {
		if (side === 'w') {
			tokens.push({
				kind: 'text',
				key: `n${index}`,
				text: `${fullmove}.`,
				spaceBefore: spaceBefore()
			});
		} else if (tokens.length === 0) {
			tokens.push({
				kind: 'text',
				key: `n${index}`,
				text: `${fullmove}...`,
				spaceBefore: false
			});
		}

		tokens.push({
			kind: 'move',
			key: `m${index}`,
			text: move.san,
			san: move.san,
			from: move.from,
			to: move.to,
			promotion: move.promotion,
			uci: move.uci,
			index,
			spaceBefore: true
		});

		side = side === 'w' ? 'b' : 'w';
		if (side === 'w') fullmove += 1;
	}

	return tokens;
}

/**
 * Replays a UCI principal variation from a position and returns it as
 * numbered SAN, for example `1. e4 e5 2. Nf3`.
 */
export function replayPv(fen: string, uciMoves: string[]): string {
	return tokenizePv(fen, uciMoves)
		.map((token) => `${token.spaceBefore ? ' ' : ''}${token.text}`)
		.join('');
}
