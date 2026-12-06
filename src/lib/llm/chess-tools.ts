import { tool } from 'ai';
import { z } from 'zod';

export const analysePositionSchema = z.object({
	fen: z.string().describe('The FEN of the position to analyse.'),
	engine: z
		.enum(['lite', 'full', 'lc0'])
		.optional()
		.describe(
			'Engine build: lite/full Stockfish, or lc0 for Leela. Defaults to the current analysis when it matches, otherwise Stockfish lite.'
		),
	network: z
		.string()
		.optional()
		.describe('Leela network id when engine is lc0. Defaults to the current network.'),
	depth: z
		.number()
		.int()
		.min(1)
		.max(24)
		.optional()
		.describe(
			'Search depth, capped at 24 for interactive use. Defaults to the LLM engine settings.'
		),
	multipv: z.number().int().min(1).max(5).optional().describe('Number of principal variations.'),
	hash: z.number().int().min(16).max(2048).optional().describe('Transposition table size in MB.'),
	threads: z.number().int().min(1).max(32).optional().describe('Engine threads.')
});

export const getMotifsSchema = z.object({
	fen: z.string().describe('The FEN whose motif features should be summarised.')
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

export const analysePositionTool = tool({
	description:
		'Analyse a chess position with the engine. Use this for arbitrary FENs, alternative depths, more lines, or a different engine. Omit the settings to reuse the analysis for this FEN; if it is already running, this tool waits for it and returns the asynchronous result. Otherwise it uses Stockfish lite with the LLM engine settings. Prefer the default engine: full Stockfish and Leela may need large downloads. Returns score, depth, principal variation and a concise raw UCI excerpt.',
	inputSchema: analysePositionSchema
});

export const getMotifsTool = tool({
	description:
		'Return a structured motif summary for any FEN: material, king safety, pawn structure, activity, space, tactics, strategic implications and the nonzero feature set. Use this to inspect historical or hypothetical positions.',
	inputSchema: getMotifsSchema
});

export const renderBoardTool = tool({
	description:
		'Display a key position inline in the chat using the same board and pieces as the main board. Do NOT render the current position: the main board already shows it, so discuss the current position in prose with square names. Use this for a key downstream or historical position that is already in the context or a previous tool result. Add squares and arrows to show plans. Refer to each rendered board explicitly in your answer, for example "the board below, after ...Qd6, shows ...".',
	inputSchema: renderBoardSchema
});

export const CHESS_TOOLS = {
	analyse_position: analysePositionTool,
	get_motifs: getMotifsTool,
	render_board: renderBoardTool
};
