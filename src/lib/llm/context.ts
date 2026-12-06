import type { AnalysisLine } from '../engine/client.svelte.js';
import { formatScore, scoreFromWhite } from '../engine/uci.js';
import { extractMotifRecord, type MotifRecord, type MotifRecordEntry } from '../motifs/index.js';

export interface EngineContext {
	name: string;
	status: 'idle' | 'searching' | 'paused' | 'unavailable';
	lines: AnalysisLine[];
	raw: string[];
}

export interface HistoricalPosition {
	fen: string;
	moveHistory: string;
}

export interface PositionContextInput {
	fen: string;
	rootFen: string;
	moves: string[];
	engine: EngineContext | null;
	history?: HistoricalPosition[];
	/** Optional precomputed motifs, so engine updates do not re-extract them. */
	motifs?: MotifRecord | null;
	motifError?: string;
}

export interface ContextEngineLine {
	multipv: number;
	depth: number;
	score: string | null;
	pv: string[];
	seldepth?: number;
	nodes?: number;
	nps?: number;
	wdl?: { win: number; draw: number; loss: number };
	movesleft?: number;
	eps?: number;
}

export interface ContextEngine {
	name: string;
	status: EngineContext['status'];
	depth: number;
	lines: ContextEngineLine[];
	raw: string[];
}

export interface PositionContext {
	fen: string;
	turn: 'w' | 'b';
	moveHistory: string;
	moves: string[];
	history: HistoricalPosition[];
	engine: ContextEngine | null;
	motifs: MotifRecord | null;
	motifError?: string;
}

const PHASE_LABELS = ['opening', 'middlegame', 'endgame'];
const TURN_LABELS = ['White', 'Black'];
const KING_SIDE_LABELS = ['queenside', 'kingside'];
const ENDGAME_LABELS = [
	'none',
	'king and queen vs king',
	'king and rook vs king',
	'king and pawn vs king',
	'minor piece only',
	'minor-piece endgame',
	'rook endgame',
	'queen endgame',
	'pawn endgame',
	'other endgame'
];
const EXCHANGE_LABELS = ['none', 'own rook for a minor', 'enemy rook for a minor'];
const PASSED_RANK_LABELS = [
	'none',
	'rank 1',
	'rank 2',
	'rank 3',
	'rank 4',
	'rank 5',
	'rank 6',
	'rank 7'
];

const COMPONENT_LABELS: Record<string, string[]> = {
	'MAT-05': ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'],
	'KIN-04': ['pawn', 'knight', 'bishop', 'rook', 'queen'],
	'ACT-15': ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'],
	'SPA-14': [
		'own rank 1',
		'own rank 2',
		'own rank 3',
		'own rank 4',
		'own rank 5',
		'own rank 6',
		'own rank 7',
		'own rank 8'
	],
	'MAT-08': ['light squares', 'dark squares'],
	'PAW-33': ['light squares', 'dark squares'],
	'LIN-08': ['light squares', 'dark squares']
};

const CATEGORY_LABELS: Record<string, string[]> = {
	'STA-01': TURN_LABELS,
	'STA-04': PHASE_LABELS,
	'END-01': ENDGAME_LABELS,
	'KIN-19': KING_SIDE_LABELS,
	'MAT-16': EXCHANGE_LABELS,
	'PAW-08': PASSED_RANK_LABELS
};

export function formatMoveHistory(rootFen: string, moves: string[]): string {
	if (moves.length === 0) return '(starting position)';

	const fields = rootFen.trim().split(/\s+/);
	let turn: 'w' | 'b' = fields[1] === 'b' ? 'b' : 'w';
	let fullmove = Number(fields[5]) || 1;
	const parts: string[] = [];

	for (const move of moves) {
		if (turn === 'w') {
			parts.push(`${fullmove}.`);
		} else if (parts.length === 0) {
			parts.push(`${fullmove}...`);
		}
		parts.push(move);
		if (turn === 'b') fullmove += 1;
		turn = turn === 'w' ? 'b' : 'w';
	}

	return parts.join(' ');
}

function relevantRawLines(raw: string[], limit = 80): string[] {
	const filtered = raw.filter((line) => /^(< info|< bestmove|> go|> position)/.test(line.trim()));
	const selected: string[] = [];
	let size = 0;
	for (let index = filtered.length - 1; index >= 0; index -= 1) {
		const line = filtered[index];
		if (selected.length >= limit || size + line.length > 12_000) break;
		selected.unshift(line);
		size += line.length + 1;
	}
	return selected;
}

function toContextEngine(engine: EngineContext, turn: 'w' | 'b', rawLimit = 80): ContextEngine {
	const lines = engine.lines.map((line): ContextEngineLine => ({
		multipv: line.multipv,
		depth: line.depth,
		score: line.score ? formatScore(scoreFromWhite(line.score, turn)) : null,
		pv: line.pv,
		seldepth: line.seldepth,
		nodes: line.nodes,
		nps: line.nps,
		wdl: line.wdl,
		movesleft: line.movesleft,
		eps: line.eps
	}));

	return {
		name: engine.name,
		status: engine.status,
		depth: lines[0]?.depth ?? 0,
		lines,
		raw: relevantRawLines(engine.raw, rawLimit)
	};
}

export function formatEngineSummary(
	engine: EngineContext | null,
	turn: 'w' | 'b',
	options: { rawLimit?: number } = {}
): string {
	return formatContextEngineSummary(
		engine ? toContextEngine(engine, turn, options.rawLimit) : null
	);
}

function formatContextEngineSummary(engine: ContextEngine | null): string {
	if (!engine) {
		return 'Engine evaluation:\nNo engine analysis was available when this message was sent.';
	}

	const lines = [
		'Engine evaluation:',
		`Engine: ${engine.name || 'unknown'}; status: ${engine.status}; reported depth: ${engine.depth}`
	];
	if (engine.lines.length === 0) {
		lines.push('No engine lines were available when this message was sent.');
	}
	for (const line of engine.lines) {
		const score = line.score ?? 'no score';
		lines.push(
			`Line ${line.multipv} (${score}, depth ${line.depth}${line.seldepth !== undefined ? `, seldepth ${line.seldepth}` : ''}): ${line.pv.join(' ') || '(no principal variation)'}`
		);
	}
	if (engine.status === 'searching') {
		lines.push('The engine search was still running, so the values above are partial.');
	} else if (engine.status === 'paused') {
		lines.push('The engine analysis was paused and may be partial.');
	}
	if (engine.raw.length > 0) {
		lines.push('Raw engine output (most recent relevant lines):');
		lines.push('```', ...engine.raw, '```');
	}
	return lines.join('\n');
}

export function buildPositionContext(input: PositionContextInput): PositionContext {
	const turn: 'w' | 'b' = input.fen.split(' ')[1] === 'b' ? 'b' : 'w';
	let motifs: MotifRecord | null;
	let motifError: string | undefined;

	if (input.motifs !== undefined) {
		motifs = input.motifs;
		motifError = input.motifError;
	} else {
		try {
			motifs = extractMotifRecord(input.fen);
		} catch (error) {
			motifs = null;
			motifError =
				error instanceof Error ? error.message : 'The motif features could not be extracted.';
		}
	}

	let engine: ContextEngine | null = null;
	if (input.engine) {
		engine = toContextEngine(input.engine, turn);
	}

	const history = (input.history ?? []).filter((entry) => entry.fen !== input.fen).slice(-6);

	return {
		fen: input.fen,
		turn,
		moveHistory: formatMoveHistory(input.rootFen, input.moves),
		moves: input.moves,
		history,
		engine,
		motifs,
		motifError
	};
}

function value(record: MotifRecord | null, id: string, side?: 'w' | 'b', component = 0): number {
	const motif = record?.motifs.find((entry) => entry.id === id);
	if (!motif) return 0;
	const values =
		side === undefined
			? (motif.global ?? [])
			: side === 'w'
				? (motif.white ?? [])
				: (motif.black ?? []);
	return values[component] ?? 0;
}

function phaseLabel(value: number): string {
	return PHASE_LABELS[value] ?? 'unknown';
}

function endgameLabel(value: number): string {
	return ENDGAME_LABELS[value] ?? 'unknown';
}

function castlingRights(record: MotifRecord | null): string {
	const mask = value(record, 'STA-02');
	const rights = [
		mask & 1 ? 'K' : '',
		mask & 2 ? 'Q' : '',
		mask & 4 ? 'k' : '',
		mask & 8 ? 'q' : ''
	].join('');
	return rights || 'none';
}

/** Short, human-readable facts that mirror the most useful motif channels. */
export function formatMotifHighlights(record: MotifRecord | null): string[] {
	if (!record) return ['Motif features were not available for this position.'];

	const profile = (side: 'w' | 'b', label: string) =>
		`${label} profile: material ${value(record, 'MAT-01', side)}, mobility ${value(record, 'ACT-16', side)}, king attackers ${value(record, 'KIN-02', side)}, ring attacked ${value(record, 'KIN-09', side)}, isolated ${value(record, 'PAW-01', side)}, doubled ${value(record, 'PAW-03', side)}, passed ${value(record, 'PAW-07', side)}, en prise ${value(record, 'TAC-06', side)}, threats ${value(record, 'TAC-18', side)}, space ${value(record, 'SPA-04', side)}`;

	return [
		profile('w', 'White'),
		profile('b', 'Black'),
		`Material: White ${value(record, 'MAT-01', 'w')}, Black ${value(record, 'MAT-01', 'b')} (balance ${value(record, 'MAT-02')})`,
		`Phase: ${phaseLabel(value(record, 'STA-04'))}; endgame type: ${endgameLabel(value(record, 'END-01'))}`,
		`Turn: ${TURN_LABELS[value(record, 'STA-01')] ?? 'unknown'}; castling rights: ${castlingRights(record)}`,
		`King safety: White attacked=${value(record, 'KIN-01', 'w')} attackers=${value(record, 'KIN-02', 'w')} ring-attacked=${value(record, 'KIN-09', 'w')} back-rank-weak=${value(record, 'KIN-30', 'w')}; Black attacked=${value(record, 'KIN-01', 'b')} attackers=${value(record, 'KIN-02', 'b')} ring-attacked=${value(record, 'KIN-09', 'b')} back-rank-weak=${value(record, 'KIN-30', 'b')}`,
		`Pawns: White isolated=${value(record, 'PAW-01', 'w')} doubled=${value(record, 'PAW-03', 'w')} passed=${value(record, 'PAW-07', 'w')} weaknesses=${value(record, 'PAW-28', 'w')}; Black isolated=${value(record, 'PAW-01', 'b')} doubled=${value(record, 'PAW-03', 'b')} passed=${value(record, 'PAW-07', 'b')} weaknesses=${value(record, 'PAW-28', 'b')}`,
		`Activity: White mobility=${value(record, 'ACT-16', 'w')} pieces-in-enemy-half=${value(record, 'SPA-06', 'w')}; Black mobility=${value(record, 'ACT-16', 'b')} pieces-in-enemy-half=${value(record, 'SPA-06', 'b')}`,
		`Space: White=${value(record, 'SPA-04', 'w')} Black=${value(record, 'SPA-04', 'b')} advantage=${value(record, 'SPA-05')}`,
		`Tactics: White en-prise=${value(record, 'TAC-06', 'w')} hanging=${value(record, 'TAC-07', 'w')} threats=${value(record, 'TAC-18', 'w')}; Black en-prise=${value(record, 'TAC-06', 'b')} hanging=${value(record, 'TAC-07', 'b')} threats=${value(record, 'TAC-18', 'b')}`
	];
}

function labelsFor(motif: MotifRecordEntry): Record<string, unknown> {
	const labels: Record<string, unknown> = {};
	const components = COMPONENT_LABELS[motif.id];
	if (components) labels.components = components;
	const categories = CATEGORY_LABELS[motif.id];
	if (categories) labels.classes = categories;
	return labels;
}

function compactMotifs(record: MotifRecord): Record<string, unknown> {
	const output: Record<string, unknown> = {};

	for (const motif of record.motifs) {
		if (motif.global) {
			output[motif.id] = {
				name: motif.name,
				kind: motif.kind,
				values: motif.global,
				...labelsFor(motif)
			};
			continue;
		}

		const white = motif.white ?? [];
		const black = motif.black ?? [];
		const nonzero = white.some((entry) => entry !== 0) || black.some((entry) => entry !== 0);
		if (!nonzero && motif.kind !== 'categorical' && motif.kind !== 'ordinal') continue;

		output[motif.id] = {
			name: motif.name,
			kind: motif.kind,
			white,
			black,
			...labelsFor(motif)
		};
	}

	return output;
}

export function formatMotifSummary(record: MotifRecord | null, error?: string): string {
	const lines: string[] = ['Key motif facts:'];
	for (const highlight of formatMotifHighlights(record)) {
		lines.push(`- ${highlight}`);
	}

	if (record) {
		lines.push(
			'',
			'Structured motif features (per-colour channels are omitted when all zero; global rows are always included):',
			'```json',
			JSON.stringify(compactMotifs(record), null, 2),
			'```'
		);
	} else {
		lines.push('', `Motif features unavailable: ${error ?? 'unknown error'}`);
	}

	return lines.join('\n');
}

export function formatPositionContext(context: PositionContext): string {
	const lines: string[] = [
		'Current position:',
		`FEN: ${context.fen}`,
		`Side to move: ${TURN_LABELS[context.turn === 'w' ? 0 : 1]}`,
		`Moves from the start: ${context.moveHistory}`,
		''
	];

	if (context.history.length > 0) {
		lines.push('Previously discussed positions (for follow-up questions):');
		for (const entry of context.history) {
			lines.push(`- FEN: ${entry.fen}`);
			lines.push(`  Moves: ${entry.moveHistory}`);
		}
		lines.push('');
	}

	lines.push(formatContextEngineSummary(context.engine));
	lines.push('', formatMotifSummary(context.motifs, context.motifError));

	return lines.join('\n');
}
