export type ImportKind = 'fen' | 'pgn' | 'empty';

const PGN_HEADER = /\[[A-Za-z][^\]]*\]/;
const PGN_MOVE_NUMBER = /\b\d+\.(?:\.\.)?\s/;
const PGN_RESULT = /\b(?:1-0|0-1|1\/2-1\/2)\b/;

/**
 * Guesses whether pasted text is a FEN or a PGN. Anything that does not carry
 * a PGN marker is treated as a FEN, so malformed FENs still reach the FEN
 * validator and produce a useful error.
 */
export function detectImport(text: string): ImportKind {
	const trimmed = text.trim();
	if (!trimmed) return 'empty';

	if (PGN_HEADER.test(trimmed) || PGN_MOVE_NUMBER.test(trimmed) || PGN_RESULT.test(trimmed)) {
		return 'pgn';
	}

	return 'fen';
}
