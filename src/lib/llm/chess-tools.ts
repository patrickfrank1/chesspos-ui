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
			'The FEN to display. It must already appear in the context or a previous tool result.'
		),
	orientation: z
		.enum(['white', 'black'])
		.optional()
		.describe('Board orientation. Defaults to white.'),
	highlights: z
		.array(z.string())
		.max(8)
		.optional()
		.describe('Squares to highlight, for example ["e7", "d6"].'),
	size: z.number().int().min(160).max(480).optional().describe('Board size in pixels.')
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
		'Render a small chess board as HTML for inline display in the chat. Only use a FEN that already appears in the context or in a previous tool result; never invent a FEN. Call get_motifs or analyse_position first for a new position. Optional highlighted squares such as the last move are supported.',
	inputSchema: renderBoardSchema
});

export const CHESS_TOOLS = {
	analyse_position: analysePositionTool,
	get_motifs: getMotifsTool,
	render_board: renderBoardTool
};
