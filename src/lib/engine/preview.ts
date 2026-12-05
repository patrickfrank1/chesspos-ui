import { replayPvMoves, type PvMove } from './pv.js';

/** The slice of an engine line the preview needs. */
export interface PvLine {
	multipv: number;
	pv: string[];
}

/** A position along a principal variation, kept only while the line exists. */
export interface PreviewState {
	base: string;
	multipv: number;
	moves: string[];
}

export interface PreviewPosition {
	fen: string;
	lastMove: PvMove | null;
	moves: PvMove[];
}

/** Starts a preview at the move at `index`, including every move before it. */
export function startPreview(base: string, line: PvLine, index: number): PreviewState | null {
	if (index < 0 || index >= line.pv.length) return null;

	return { base, multipv: line.multipv, moves: line.pv.slice(0, index + 1) };
}

/**
 * A preview stays available while the engine still shows the previewed moves
 * as the start of the same line. Deepening the line keeps it; replacing the
 * variation removes it.
 */
export function isPreviewValid(preview: PreviewState, lines: PvLine[]): boolean {
	const line = lines.find((candidate) => candidate.multipv === preview.multipv);
	if (!line || line.pv.length < preview.moves.length) return false;

	return preview.moves.every((move, index) => line.pv[index] === move);
}

/**
 * Moves one step along the live line. Going back from the first move leaves
 * the preview, and going forward at the end of the line stays put.
 */
export function stepPreview(
	preview: PreviewState,
	direction: -1 | 1,
	lines: PvLine[]
): PreviewState | null {
	if (direction === -1) {
		if (preview.moves.length <= 1) return null;

		return { ...preview, moves: preview.moves.slice(0, -1) };
	}

	const line = lines.find((candidate) => candidate.multipv === preview.multipv);
	if (!line || !isPreviewValid(preview, lines)) return null;
	if (line.pv.length <= preview.moves.length) return preview;

	return { ...preview, moves: [...preview.moves, line.pv[preview.moves.length]] };
}

/** The board position for a preview. */
export function previewPosition(preview: PreviewState): PreviewPosition {
	const moves = replayPvMoves(preview.base, preview.moves);
	const last = moves[moves.length - 1];

	return {
		fen: last?.fen ?? preview.base,
		lastMove: last ?? null,
		moves
	};
}
