import { getToolName, isToolUIPart, type UIMessage } from 'ai';

export type ChatPart = UIMessage['parts'][number];
export type TextChatPart = Extract<ChatPart, { type: 'text' }>;

export interface ChatPartEntry {
	key: string;
	part: ChatPart;
}

export type MessageSegment =
	| { kind: 'activity'; key: string; entries: ChatPartEntry[] }
	| { kind: 'text'; key: string; part: TextChatPart }
	| { kind: 'board'; key: string; part: ChatPart };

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
		case 'request_analysis_settings':
			return 'Settings request';
		case 'search_position':
			return 'Position search';
		case 'find_steering_vectors':
			return 'Steering catalogue';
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

function partKey(part: ChatPart, index: number): string {
	// Provider ids are not guaranteed to be unique within a message (some
	// providers reuse the same reasoning id for multiple steps), so include the
	// stable part index as well.
	if (isToolUIPart(part)) return `tool-${part.toolCallId ?? 'call'}-${index}`;
	if (part.type === 'reasoning') return `reasoning-${part.id ?? 'part'}-${index}`;
	if (part.type === 'text') return `text-${index}`;
	return `${part.type}-${index}`;
}

/**
 * Split a message into stable segments: consecutive reasoning/tool activity is
 * grouped, answer text keeps its place, and rendered boards move to the end.
 * Keys use tool-call ids and original indices so components keep their open
 * state while the stream appends new parts.
 */
export function displayMessageSegments(parts: readonly ChatPart[]): MessageSegment[] {
	const segments: MessageSegment[] = [];
	const boards: MessageSegment[] = [];
	let activity: ChatPartEntry[] = [];
	let activityKey = '';

	const flushActivity = () => {
		if (activity.length === 0) return;
		segments.push({ kind: 'activity', key: activityKey, entries: activity });
		activity = [];
		activityKey = '';
	};

	parts.forEach((part, index) => {
		const key = partKey(part, index);
		if (part.type === 'text') {
			flushActivity();
			segments.push({ kind: 'text', key, part });
			return;
		}
		if (isToolUIPart(part) && getToolName(part) === 'render_board') {
			boards.push({ kind: 'board', key, part });
			return;
		}
		if (part.type === 'reasoning' || isToolUIPart(part)) {
			if (!activityKey) activityKey = `activity-${index}`;
			activity.push({ key, part });
		}
	});

	flushActivity();
	return [...segments, ...boards];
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
