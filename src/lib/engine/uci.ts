export type Score = { kind: 'cp'; value: number } | { kind: 'mate'; in: number };

export interface UciOption {
	name: string;
	type: string;
	default?: string;
	min?: number;
	max?: number;
}

export interface Wdl {
	win: number;
	draw: number;
	loss: number;
}

export interface UciInfo {
	depth: number;
	seldepth?: number;
	multipv: number;
	score?: Score;
	nodes?: number;
	nps?: number;
	time?: number;
	hashfull?: number;
	tbhits?: number;
	wdl?: Wdl;
	movesleft?: number;
	eps?: number;
	cpuload?: number;
	pv: string[];
}

export type UciEvent =
	| { type: 'id'; name: string }
	| { type: 'uciok' }
	| { type: 'readyok' }
	| { type: 'info'; info: UciInfo }
	| { type: 'bestmove'; move: string | null }
	| { type: 'option'; option: UciOption }
	| { type: 'unknown'; line: string };

const OPTION_LINE = /^option name (.+?) type (\w+)(.*)$/;

function parseOption(line: string): UciOption {
	const match = OPTION_LINE.exec(line);
	if (!match) return { name: '', type: 'unknown' };

	const [, name, type, rest] = match;
	const option: UciOption = { name, type };
	const defaultValue = /(?:^|\s)default (.*?)(?=\s(?:min|max|var)\s|$)/.exec(rest);
	const min = /\smin (-?\d+)/.exec(rest);
	const max = /\smax (-?\d+)/.exec(rest);

	if (defaultValue) option.default = defaultValue[1];
	if (min) option.min = Number(min[1]);
	if (max) option.max = Number(max[1]);

	return option;
}

function parseInfo(line: string): UciInfo {
	const tokens = line.split(/\s+/);
	const info: UciInfo = { depth: 0, multipv: 1, pv: [] };

	for (let index = 1; index < tokens.length; index += 1) {
		const token = tokens[index];

		switch (token) {
			case 'depth':
				info.depth = Number(tokens[++index]);
				break;
			case 'seldepth':
				info.seldepth = Number(tokens[++index]);
				break;
			case 'multipv':
				info.multipv = Number(tokens[++index]);
				break;
			case 'nodes':
				info.nodes = Number(tokens[++index]);
				break;
			case 'nps':
				info.nps = Number(tokens[++index]);
				break;
			case 'time':
				info.time = Number(tokens[++index]);
				break;
			case 'hashfull':
				info.hashfull = Number(tokens[++index]);
				break;
			case 'tbhits':
				info.tbhits = Number(tokens[++index]);
				break;
			case 'cpuload':
				info.cpuload = Number(tokens[++index]);
				break;
			case 'movesleft':
				info.movesleft = Number(tokens[++index]);
				break;
			case 'eps':
				info.eps = Number(tokens[++index]);
				break;
			case 'wdl': {
				const win = Number(tokens[++index]);
				const draw = Number(tokens[++index]);
				const loss = Number(tokens[++index]);
				info.wdl = { win, draw, loss };
				break;
			}
			case 'score': {
				const kind = tokens[++index];
				const value = Number(tokens[++index]);
				if (kind === 'cp') info.score = { kind: 'cp', value };
				else if (kind === 'mate') info.score = { kind: 'mate', in: value };
				break;
			}
			case 'pv':
				info.pv = tokens.slice(index + 1);
				index = tokens.length;
				break;
			default:
				break;
		}
	}

	return info;
}

export function parseUciLine(raw: string): UciEvent {
	const line = raw.trim();

	if (line === 'uciok') return { type: 'uciok' };
	if (line === 'readyok') return { type: 'readyok' };
	if (line.startsWith('id name ')) return { type: 'id', name: line.slice('id name '.length) };
	if (line.startsWith('option name ')) return { type: 'option', option: parseOption(line) };
	if (line === 'info' || line.startsWith('info ')) return { type: 'info', info: parseInfo(line) };

	if (line.startsWith('bestmove')) {
		const move = line.split(/\s+/)[1];
		return { type: 'bestmove', move: move && move !== '(none)' ? move : null };
	}

	return { type: 'unknown', line };
}

/** UCI scores are from the side to move; analysis panels show White's view. */
export function scoreFromWhite(score: Score, turn: 'w' | 'b'): Score {
	if (turn === 'w') return score;

	return score.kind === 'cp'
		? { kind: 'cp', value: -score.value }
		: { kind: 'mate', in: -score.in };
}

/**
 * UCI info lines report `score cp`, `score mate` and `wdl` from the side to
 * move. Convert a raw line to White's point of view so any score included in a
 * conversation or tool result has the same sign convention as the formatted
 * lines (+ favors White, - favors Black).
 */
export function convertUciLineToWhite(line: string, turn: 'w' | 'b'): string {
	if (turn === 'w') return line;

	return line
		.replace(/\bscore (cp|mate) (-?\d+)/g, (_match, kind: string, value: string) => {
			return `score ${kind} ${-Number(value)}`;
		})
		.replace(/\bwdl (\d+) (\d+) (\d+)\b/g, (_match, win: string, draw: string, loss: string) => {
			return `wdl ${loss} ${draw} ${win}`;
		});
}

/**
 * White's share of the evaluation bar, as a win probability. The logistic
 * scale is the one Lichess uses, which keeps small advantages visible without
 * letting a large score flatten the bar completely.
 */
const WIN_RATE_SCALE = 0.00368208;

export function whiteShare(score: Score | null): number {
	if (!score) return 0.5;
	if (score.kind === 'mate') return score.in > 0 ? 1 : score.in < 0 ? 0 : 0.5;

	return 1 / (1 + Math.exp(-WIN_RATE_SCALE * score.value));
}

export function formatScore(score: Score): string {
	if (score.kind === 'mate') {
		return score.in >= 0 ? `M${score.in}` : `-M${Math.abs(score.in)}`;
	}

	const pawns = score.value / 100;
	return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)}`;
}
