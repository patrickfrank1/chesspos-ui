import { tool } from 'ai';
import { z } from 'zod';

export const analysePositionSchema = z.object({
	fen: z
		.string()
		.optional()
		.describe('The FEN of the position to analyse. Omit when using a virtual board boardId.'),
	boardId: z
		.string()
		.optional()
		.describe(
			"Virtual board id created in this conversation. Analyses the board's current position."
		),
	depth: z
		.number()
		.int()
		.min(1)
		.max(24)
		.optional()
		.describe(
			'Virtual-board search depth override (capped at 24). Ignored for physical positions.'
		),
	multipv: z
		.number()
		.int()
		.min(1)
		.max(5)
		.optional()
		.describe('Virtual-board number of principal variations. Ignored for physical positions.'),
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
		.describe('Virtual-board transposition table size in MB. Ignored for physical positions.'),
	threads: z
		.number()
		.int()
		.min(1)
		.max(32)
		.optional()
		.describe('Virtual-board threads override. Ignored for physical positions.')
});

export const searchPositionSchema = z.object({
	fen: z
		.string()
		.optional()
		.describe('FEN of the position to search from. Omit when using a virtual board boardId.'),
	boardId: z
		.string()
		.optional()
		.describe('Virtual board id in this conversation whose current position should be searched.'),
	limit: z.number().int().min(1).max(20).optional().describe('Maximum number of matches.')
});

export const getMotifsSchema = z.object({
	fen: z.string().describe('The FEN whose motif features should be summarised.')
});

export const virtualBoardSchema = z.object({
	boardId: z
		.string()
		.optional()
		.describe(
			'Existing virtual board id in this conversation to evolve. Omit to create a new virtual board.'
		),
	label: z.string().optional().describe('Optional short label when creating a new virtual board.'),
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
		'Analyse a physical/arbitrary position (pass fen) or a conversation virtual board (pass boardId). Always uses the engine/network configured in the Analysis tab. Physical-board analyses use the configured search settings and are recorded on that board; virtual-board analyses may override depth/multipv/hash/threads and are recorded on the virtual board. Reuses the running/completed analysis when possible. Returns score, depth, principal variation and a concise raw UCI excerpt.',
	inputSchema: analysePositionSchema
});

export const searchPositionTool = tool({
	description:
		'Search for positions similar to a physical or conversation virtual board position. The position-search backend is currently a placeholder and may report that search is not available yet.',
	inputSchema: searchPositionSchema
});

export const getMotifsTool = tool({
	description:
		'Return the complete motif catalogue for any FEN: every motif with its unambiguous definition, description and value (including zero values), plus material, king safety, pawn structure, activity, space, tactics and strategic implications. Use this to inspect historical or hypothetical positions.',
	inputSchema: getMotifsSchema
});

export const virtualBoardTool = tool({
	description:
		'Create or evolve a conversation-scoped virtual chess board instead of constructing a FEN in your head. Omit boardId to create a new virtual board from the current physical position (or fen), or pass boardId to play moves/edit an existing virtual board. Returns its conversation boardId, exact FEN, side to move, ASCII board, legal moves and position status. Pass boardId to analyse_position for virtual analysis, or the returned FEN to get_motifs/render_board.',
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
	search_position: searchPositionTool,
	virtual_board: virtualBoardTool,
	render_board: renderBoardTool,
	request_analysis_settings: requestAnalysisSettingsTool
};
