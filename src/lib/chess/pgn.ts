import { Chess } from 'chess.js';
import type { MoveInput } from './game-tree.svelte.js';

export interface PgnGame {
	startFen: string;
	moves: MoveInput[];
}

export type PgnParseResult = { ok: true; game: PgnGame } | { ok: false; error: string };

/**
 * Returns only the first game from a PGN file. A header block that appears
 * after move text starts the next game.
 */
export function firstGame(pgn: string): string {
	const lines = pgn.trim().split(/\r?\n/);
	let seenMoveText = false;

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index].trim();
		if (!line) continue;

		if (line.startsWith('[')) {
			if (seenMoveText) return lines.slice(0, index).join('\n');
			continue;
		}

		seenMoveText = true;
	}

	return lines.join('\n');
}

/**
 * Parses the main line of the first game in a PGN. Variations are ignored by
 * chess.js, and the parsed moves are ready to be added to a GameTree.
 */
export function parsePgn(pgn: string): PgnParseResult {
	const chess = new Chess();

	try {
		chess.loadPgn(firstGame(pgn));
	} catch (error) {
		return {
			ok: false,
			error: error instanceof Error ? error.message : 'Invalid PGN.'
		};
	}

	const history = chess.history({ verbose: true });
	const startFen = history[0]?.before ?? chess.fen();

	return {
		ok: true,
		game: {
			startFen,
			moves: history.map((move) => ({
				from: move.from,
				to: move.to,
				promotion: move.promotion,
				san: move.san,
				fen: move.after
			}))
		}
	};
}
