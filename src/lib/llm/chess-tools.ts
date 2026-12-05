import { tool } from 'ai';
import { z } from 'zod';

export const analysePositionSchema = z.object({
	fen: z.string().describe('The FEN of the position to analyse.'),
	engine: z
		.enum(['lite', 'full', 'lc0'])
		.optional()
		.describe(
			'Engine build: lite/full Stockfish, or lc0 for Leela. Defaults to the current engine.'
		),
	network: z
		.string()
		.optional()
		.describe('Leela network id when engine is lc0. Defaults to the current network.'),
	depth: z
		.number()
		.int()
		.min(1)
		.max(30)
		.optional()
		.describe('Search depth. Defaults to the LLM engine settings.'),
	multipv: z.number().int().min(1).max(5).optional().describe('Number of principal variations.'),
	hash: z.number().int().min(16).max(2048).optional().describe('Transposition table size in MB.'),
	threads: z.number().int().min(1).max(32).optional().describe('Engine threads.')
});

export const getMotifsSchema = z.object({
	fen: z.string().describe('The FEN whose motif features should be summarised.')
});

export const renderBoardSchema = z.object({
	fen: z.string().describe('The FEN to display.'),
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
		'Analyse a chess position with the engine. Use this for arbitrary FENs, alternative depths, more lines, or a different engine. Omit the settings to reuse the current analysis when it matches the position. Returns score, depth, principal variation and raw UCI lines.',
	inputSchema: analysePositionSchema
});

export const getMotifsTool = tool({
	description:
		'Return a structured motif summary for any FEN: material, king safety, pawn structure, activity, space, tactics, strategic implications and the nonzero feature set. Use this to inspect historical or hypothetical positions.',
	inputSchema: getMotifsSchema
});

export const renderBoardTool = tool({
	description:
		'Render a small chess board as HTML for inline display in the chat. Use this whenever showing a position helps. Provide the FEN and optional highlighted squares such as the last move.',
	inputSchema: renderBoardSchema
});

export const CHESS_TOOLS = {
	analyse_position: analysePositionTool,
	get_motifs: getMotifsTool,
	render_board: renderBoardTool
};
