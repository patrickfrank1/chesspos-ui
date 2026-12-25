import { tool } from 'ai';
import { z } from 'zod';

export const analysePositionSchema = z.object({
	fen: z.string().describe('The FEN of the position to analyse.')
});

export const getMotifsSchema = z.object({
	fen: z.string().describe('The FEN whose motif features should be summarised.')
});

export const virtualBoardSchema = z.object({
	fen: z
		.string()
		.optional()
		.describe('Starting FEN. Defaults to the position currently shown on the main board.'),
	clear: z
		.boolean()
		.optional()
		.describe(
			'Start from an empty board instead of the FEN; the fen option is ignored. Place both kings with the pieces option.'
		),
	moves: z
		.array(z.string())
		.max(24)
		.optional()
		.describe(
			'Moves to play from the starting position, in SAN (Rxd4, Nf3) or UCI (d1d4). Applied after the piece edits.'
		),
	pieces: z
		.array(
			z.object({
				square: z.string().describe('Square in algebraic notation, for example "d5".'),
				piece: z
					.string()
					.nullable()
					.describe(
						'Piece in FEN letter form: uppercase is White (K,Q,R,B,N,P), lowercase is Black (k,q,r,b,n,p). Use null to empty the square. Entries are applied in order.'
					)
			})
		)
		.max(32)
		.optional()
		.describe('Place or remove pieces before playing moves.'),
	turn: z.enum(['w', 'b']).optional().describe('Set the side to move after the edits and moves.'),
	castling: z.string().optional().describe('Castling rights to force, for example "KQkq" or "-".'),
	enPassant: z
		.string()
		.nullable()
		.optional()
		.describe('En-passant target square to force, for example "e3", or null for none.'),
	halfmove: z.number().int().min(0).optional().describe('Halfmove clock for the resulting FEN.'),
	fullmove: z.number().int().min(1).optional().describe('Fullmove number for the resulting FEN.')
});

export const renderBoardSchema = z.object({
	fen: z
		.string()
		.describe(
			'The FEN to display. It must be a key downstream or historical position that already appears in the context or a previous tool result. Never pass the current position.'
		),
	orientation: z
		.enum(['white', 'black'])
		.optional()
		.describe('Board orientation. Defaults to the side to move.'),
	highlights: z
		.array(z.string())
		.max(8)
		.optional()
		.describe('Squares to highlight, for example ["e7", "d6"].'),
	arrows: z
		.array(
			z.object({
				from: z.string().describe('Origin square, for example "d1".'),
				to: z.string().describe('Target square, for example "d8".')
			})
		)
		.max(6)
		.optional()
		.describe('Plans or piece routes to draw as arrows, for example [{ from: "d1", to: "d8" }].'),
	caption: z
		.string()
		.max(120)
		.optional()
		.describe('Short caption naming the position or idea shown on the board.')
});

export const requestAnalysisSettingsSchema = z
	.object({
		reason: z
			.string()
			.min(1)
			.max(300)
			.describe(
				'Short explanation of what evidence you need and why the current settings are insufficient.'
			),
		depth: z.number().int().min(1).max(30).optional().describe('Requested search depth.'),
		multipv: z
			.number()
			.int()
			.min(1)
			.max(5)
			.optional()
			.describe('Requested number of principal variations.'),
		hash: z
			.union([
				z.literal(16),
				z.literal(32),
				z.literal(64),
				z.literal(128),
				z.literal(256),
				z.literal(512)
			])
			.optional()
			.describe('Requested transposition table size in MB.'),
		threads: z.number().int().min(1).max(32).optional().describe('Requested engine threads.')
	})
	.refine(
		(value) =>
			value.depth !== undefined ||
			value.multipv !== undefined ||
			value.hash !== undefined ||
			value.threads !== undefined,
		{ message: 'Request at least one analysis setting.' }
	);

export const analysePositionTool = tool({
	description:
		'Analyse a chess position with the engine and settings configured in the Analysis tab. You cannot choose a different engine, depth, line count or other search parameters. Reuse the running or completed analysis for this FEN; if none exists, this tool starts one with the configured settings and records it on the physical board when applicable. Returns score, depth, principal variation and a concise raw UCI excerpt.',
	inputSchema: analysePositionSchema
});

export const getMotifsTool = tool({
	description:
		'Return the complete motif catalogue for any FEN: every motif with its unambiguous definition, description and value (including zero values), plus material, king safety, pawn structure, activity, space, tactics and strategic implications. Use this to inspect historical or hypothetical positions.',
	inputSchema: getMotifsSchema
});

export const virtualBoardTool = tool({
	description:
		'Manipulate a virtual chess board instead of constructing a FEN in your head. Start from a FEN (defaults to the current position), place or remove pieces, and play moves. Returns the exact resulting FEN, side to move, an ASCII board, the legal moves and the position status. Use this for every hypothetical, alternative line, or "what if" question, then pass the returned FEN verbatim to analyse_position, get_motifs or render_board.',
	inputSchema: virtualBoardSchema
});

export const renderBoardTool = tool({
	description:
		'Display a key position inline in the chat using the same board and pieces as the main board. Do NOT render the current position: the main board already shows it, so discuss the current position in prose with square names. Use this for a key downstream or historical position that is already in the context or a previous tool result. Add squares and arrows to show plans. Refer to each rendered board explicitly in your answer, for example "the board below, after ...Qd6, shows ...".',
	inputSchema: renderBoardSchema
});

export const requestAnalysisSettingsTool = tool({
	description:
		'Ask the user to change the Analysis settings when the configured engine/search settings are too restrictive for the question (for example too few lines or too shallow depth). This never changes settings. The user sees a request card and decides whether to change them.',
	inputSchema: requestAnalysisSettingsSchema
});

export const CHESS_TOOLS = {
	analyse_position: analysePositionTool,
	get_motifs: getMotifsTool,
	virtual_board: virtualBoardTool,
	render_board: renderBoardTool,
	request_analysis_settings: requestAnalysisSettingsTool
};
