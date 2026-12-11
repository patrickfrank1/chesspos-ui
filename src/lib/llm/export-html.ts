import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { Chess } from 'chess.js';
import piecesSprite from 'cm-chessboard/assets/pieces/standard.svg?raw';
import { getToolName, isToolUIPart, type UIMessage } from 'ai';
import {
	boardOutput,
	orderedMessageParts,
	textOutput,
	toolLabel,
	type BoardView,
	type ChatPart
} from './chat-parts.js';

export interface ExportPosition {
	fen: string;
	moveHistory?: string;
	engineSummary?: string;
	orientation?: 'white' | 'black';
}

export interface ConversationExportOptions {
	title?: string;
	exportedAt?: Date;
	filename?: string;
	position?: ExportPosition;
}

const FILES = 'abcdefgh';

const PIECE_SPRITE = piecesSprite
	.replace(/^[\s\S]*?<svg[^>]*>/, '')
	.replace(/<\/svg>\s*$/, '')
	.replace(/<title>[\s\S]*?<\/title>/, '')
	.replace(/<desc>[\s\S]*?<\/desc>/, '')
	.replace(/\sid="(?:Shape|Group)"/g, '');

const EXPORT_STYLES = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body {
	margin: 0;
	background: #f5f5f2;
	color: #1c1c1a;
	font: 15px/1.55 ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
}
.page { max-width: 880px; margin: 0 auto; padding: 32px 20px 64px; }
header { margin-bottom: 24px; }
h1 { margin: 0 0 4px; font-size: 22px; line-height: 1.2; }
.meta { margin: 0; color: #6b6b66; font-size: 12px; }
.message {
	margin: 0 0 16px;
	padding: 14px 16px;
	border: 1px solid #d9d9d4;
	border-radius: 10px;
	background: #fff;
}
.message.user { background: #f0f0ec; }
.role {
	margin-bottom: 8px;
	color: #6b6b66;
	font-size: 10px;
	font-weight: 600;
	letter-spacing: 0.08em;
	text-transform: uppercase;
}
.prose p { margin: 0 0 8px; }
.prose p:last-child { margin-bottom: 0; }
.prose ul, .prose ol { margin: 0 0 8px; padding-left: 22px; }
.prose li { margin: 0 0 2px; }
.prose h1, .prose h2, .prose h3 { margin: 12px 0 6px; line-height: 1.25; }
.prose h1 { font-size: 18px; }
.prose h2 { font-size: 16px; }
.prose h3 { font-size: 15px; }
.prose code {
	padding: 1px 4px;
	border-radius: 4px;
	background: #f0f0ec;
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	font-size: 0.86em;
}
.prose pre {
	margin: 0 0 8px;
	padding: 8px 10px;
	overflow-x: auto;
	border-radius: 6px;
	background: #f4f4f1;
}
.prose pre code { padding: 0; background: transparent; }
.prose blockquote {
	margin: 0 0 8px;
	padding-left: 10px;
	border-left: 3px solid #d9d9d4;
	color: #6b6b66;
}
.prose table { width: 100%; border-collapse: collapse; font-size: 13px; }
.prose th, .prose td { padding: 4px 6px; border: 1px solid #d9d9d4; text-align: left; }
.prose a { color: inherit; }
details {
	margin: 8px 0;
	padding: 8px 10px;
	border: 1px solid #d9d9d4;
	border-radius: 8px;
	font-size: 13px;
}
details > summary { cursor: pointer; color: #6b6b66; }
details[open] > summary { margin-bottom: 6px; }
details.reasoning { background: #fbfbf8; }
.tool .prose { font-size: 12px; }
.error { color: #b42318; }
.board { max-width: 360px; margin: 12px 0; }
.board svg { display: block; width: 100%; height: auto; border-radius: 8px; }
figcaption { margin-top: 6px; color: #6b6b66; font-size: 12px; }
figcaption.fen { margin-top: 4px; font-size: 10px; line-height: 1.4; word-break: break-all; }
.position {
	margin: 0 0 20px;
	padding: 14px 16px;
	border: 1px solid #d9d9d4;
	border-radius: 10px;
	background: #fff;
}
.position h2 { margin: 0 0 10px; font-size: 16px; line-height: 1.25; }
.position-grid {
	display: grid;
	grid-template-columns: minmax(0, 360px) minmax(0, 1fr);
	gap: 16px;
	align-items: start;
}
.position-copy p { margin: 0 0 8px; font-size: 13px; }
.position-copy p:last-child { margin-bottom: 0; }
.position-copy code { word-break: break-all; }
.empty { color: #6b6b66; }
@media (max-width: 640px) {
	.position-grid { grid-template-columns: 1fr; }
}
@media print {
	body { background: #fff; }
	.page { max-width: none; padding: 0; }
	.message { break-inside: avoid; border-color: #bbb; }
	details { break-inside: avoid; }
}
`;

function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (character) => {
		switch (character) {
			case '&':
				return '&amp;';
			case '<':
				return '&lt;';
			case '>':
				return '&gt;';
			case '"':
				return '&quot;';
			default:
				return '&#39;';
		}
	});
}

function renderMarkdown(text: string): string {
	if (typeof window === 'undefined') return `<pre>${escapeHtml(text)}</pre>`;
	const raw = marked.parse(text, { async: false, gfm: true, breaks: true });
	return DOMPurify.sanitize(raw, {
		USE_PROFILES: { html: true },
		FORBID_TAGS: ['script', 'style', 'link', 'iframe', 'object', 'embed', 'img'],
		FORBID_ATTR: ['srcset']
	});
}

interface BoardPoint {
	x: number;
	y: number;
}

function boardPoint(square: string, orientation: 'white' | 'black'): BoardPoint | null {
	if (!/^[a-h][1-8]$/.test(square)) return null;
	const file = FILES.indexOf(square[0]);
	const rank = Number(square[1]);
	return orientation === 'white'
		? { x: file + 0.5, y: 8.5 - rank }
		: { x: 7 - file + 0.5, y: rank - 0.5 };
}

function renderArrow(
	from: string,
	to: string,
	orientation: 'white' | 'black',
	markerId: string
): string {
	const start = boardPoint(from, orientation);
	const end = boardPoint(to, orientation);
	if (!start || !end) return '';
	const dx = end.x - start.x;
	const dy = end.y - start.y;
	const length = Math.hypot(dx, dy);
	if (length === 0) return '';
	const trim = 0.3;
	const x1 = start.x + (dx / length) * trim;
	const y1 = start.y + (dy / length) * trim;
	const x2 = end.x - (dx / length) * trim;
	const y2 = end.y - (dy / length) * trim;
	return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f59e0b" stroke-width="0.14" stroke-linecap="round" marker-end="url(#${markerId})"/>`;
}

function renderBoard(board: BoardView, index: number): string {
	let chess: Chess;
	try {
		chess = new Chess(board.fen);
	} catch {
		return `<figure class="board" data-fen="${escapeHtml(board.fen)}"><pre>${escapeHtml(board.fen)}</pre></figure>`;
	}

	const grid = chess.board();
	const highlights = new Set(board.highlights);
	const whiteOrientation = board.orientation === 'white';
	const squares: string[] = [];
	const pieces: string[] = [];

	for (let row = 0; row < 8; row += 1) {
		for (let column = 0; column < 8; column += 1) {
			const file = whiteOrientation ? column : 7 - column;
			const rank = whiteOrientation ? 8 - row : row + 1;
			const square = `${FILES[file]}${rank}`;
			const light = (file + rank) % 2 === 0;
			squares.push(
				`<rect x="${column}" y="${row}" width="1" height="1" fill="${light ? '#eadfc8' : '#70905f'}"/>`
			);
			if (highlights.has(square)) {
				squares.push(
					`<rect x="${column}" y="${row}" width="1" height="1" fill="#f59e0b" opacity="0.38"/>`
				);
			}

			const piece = grid[whiteOrientation ? row : 7 - row][file];
			if (!piece) continue;
			const key = `${piece.color}${piece.type}`;
			pieces.push(
				`<use href="#${key}" xlink:href="#${key}" transform="translate(${column} ${row}) scale(0.025)"/>`
			);
		}
	}

	const markerId = `board-arrow-${index}`;
	const marker = `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b"/></marker></defs>`;
	const arrows = board.arrows
		.map((arrow) => renderArrow(arrow.from, arrow.to, board.orientation, markerId))
		.join('');
	const caption = board.caption ? `<figcaption>${escapeHtml(board.caption)}</figcaption>` : '';
	const turn = board.fen.split(' ')[1] === 'b' ? 'Black to move' : 'White to move';

	return `<figure class="board" data-fen="${escapeHtml(board.fen)}"><svg viewBox="0 0 8 8" role="img" aria-label="${escapeHtml(`Chess position ${board.fen}`)}">${marker}${squares.join('')}${pieces.join('')}${arrows}</svg>${caption}<figcaption class="fen">${turn} · <code>${escapeHtml(board.fen)}</code></figcaption></figure>`;
}

function renderPosition(position: ExportPosition, index: number): string {
	const board: BoardView = {
		fen: position.fen,
		orientation: position.orientation ?? (position.fen.split(' ')[1] === 'b' ? 'black' : 'white'),
		highlights: [],
		arrows: [],
		caption: 'Current position'
	};
	const moves = position.moveHistory?.trim();
	const engine = position.engineSummary?.trim();

	return `<section class="position"><h2>Current position</h2><div class="position-grid">${renderBoard(board, index)}<div class="position-copy">${moves ? `<p><strong>Moves:</strong> ${escapeHtml(moves)}</p>` : ''}${engine ? `<p><strong>Engine:</strong> ${escapeHtml(engine)}</p>` : ''}</div></div></section>`;
}

function renderPart(part: ChatPart, nextBoardIndex: () => number): string {
	if (part.type === 'text') {
		return `<div class="prose">${renderMarkdown(part.text)}</div>`;
	}
	if (part.type === 'reasoning') {
		return `<details class="reasoning" open><summary>Reasoning</summary><div class="prose">${renderMarkdown(part.text)}</div></details>`;
	}
	if (!isToolUIPart(part)) return '';

	const name = getToolName(part);
	if (part.state === 'output-available' && name === 'render_board') {
		const board = boardOutput(part.output);
		if (board) return renderBoard(board, nextBoardIndex());
	}
	if (part.state === 'output-error') {
		return `<details class="tool" open><summary>${escapeHtml(toolLabel(name))}</summary><p class="error">${escapeHtml(part.errorText ?? 'The tool failed.')}</p></details>`;
	}
	if (part.state === 'output-available') {
		return `<details class="tool" open><summary>${escapeHtml(toolLabel(name))}</summary><div class="prose">${renderMarkdown(textOutput(part.output))}</div></details>`;
	}
	return `<details class="tool" open><summary>${escapeHtml(toolLabel(name))}</summary><p>Running…</p></details>`;
}

function renderMessage(message: UIMessage, nextBoardIndex: () => number): string {
	const role = message.role === 'user' ? 'You' : message.role === 'assistant' ? 'Coach' : 'System';
	const content = orderedMessageParts(message.parts)
		.map((part) => renderPart(part, nextBoardIndex))
		.join('\n');
	return `<section class="message ${escapeHtml(message.role)}"><div class="role">${escapeHtml(role)}</div>${content}</section>`;
}

export function exportConversationHtml(
	messages: readonly UIMessage[],
	options: ConversationExportOptions = {}
): string {
	const title = options.title?.trim() || 'Chess coach conversation';
	const exportedAt = (options.exportedAt ?? new Date()).toISOString();
	let boardIndex = 0;
	const position = options.position ? renderPosition(options.position, boardIndex++) : '';
	const body = messages.map((message) => renderMessage(message, () => boardIndex++)).join('\n');

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${EXPORT_STYLES}</style>
</head>
<body>
<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>${PIECE_SPRITE}</defs></svg>
<div class="page">
<header>
<h1>${escapeHtml(title)}</h1>
<p class="meta">Exported ${escapeHtml(exportedAt)}</p>
</header>
<main>
${position}
${body || '<p class="empty">No conversation to export.</p>'}
</main>
</div>
</body>
</html>`;
}

export function conversationHtmlFilename(date = new Date()): string {
	const pad = (value: number) => String(value).padStart(2, '0');
	return `chess-coach-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.html`;
}

export function downloadConversationHtml(
	messages: readonly UIMessage[],
	options: ConversationExportOptions = {}
): void {
	const date = options.exportedAt ?? new Date();
	const html = exportConversationHtml(messages, { ...options, exportedAt: date });
	const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = options.filename ?? conversationHtmlFilename(date);
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
