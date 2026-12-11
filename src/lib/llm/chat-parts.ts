import { getToolName, isToolUIPart, type UIMessage } from 'ai';

export type ChatPart = UIMessage['parts'][number];

export interface BoardView {
	fen: string;
	orientation: 'white' | 'black';
	highlights: string[];
	arrows: { from: string; to: string }[];
	caption?: string;
}

export function boardOutput(output: unknown): BoardView | null {
	if (typeof output !== 'object' || output === null || !('fen' in output)) return null;
	const value = output as Record<string, unknown>;
	if (typeof value.fen !== 'string') return null;
	const highlights = Array.isArray(value.highlights)
		? value.highlights.filter((square): square is string => typeof square === 'string')
		: [];
	const arrows = Array.isArray(value.arrows)
		? value.arrows.flatMap((arrow) => {
				if (typeof arrow !== 'object' || arrow === null) return [];
				const candidate = arrow as { from?: unknown; to?: unknown };
				return typeof candidate.from === 'string' && typeof candidate.to === 'string'
					? [{ from: candidate.from, to: candidate.to }]
					: [];
			})
		: [];
	return {
		fen: value.fen,
		orientation: value.orientation === 'black' ? 'black' : 'white',
		highlights,
		arrows,
		...(typeof value.caption === 'string' ? { caption: value.caption } : {})
	};
}

export function toolLabel(name: string): string {
	switch (name) {
		case 'analyse_position':
			return 'Engine analysis';
		case 'get_motifs':
			return 'Motif summary';
		case 'virtual_board':
			return 'Virtual board';
		case 'render_board':
			return 'Board';
		default:
			return name;
	}
}

export function textOutput(output: unknown): string {
	if (typeof output === 'string') return output;
	if (output === null || output === undefined) return '';
	try {
		return JSON.stringify(output, null, 2) ?? '';
	} catch {
		return 'Tool output unavailable.';
	}
}

/**
 * Rich activity stays above the answer, while rendered boards move below the
 * answer so "the board below" matches what the reader sees.
 */
export function orderedMessageParts(parts: readonly ChatPart[]): ChatPart[] {
	const activity: ChatPart[] = [];
	const text: ChatPart[] = [];
	const boards: ChatPart[] = [];

	for (const part of parts) {
		if (part.type === 'text') {
			text.push(part);
		} else if (isToolUIPart(part) && getToolName(part) === 'render_board') {
			boards.push(part);
		} else if (part.type === 'reasoning' || isToolUIPart(part)) {
			activity.push(part);
		}
	}

	return [...activity, ...text, ...boards];
}
