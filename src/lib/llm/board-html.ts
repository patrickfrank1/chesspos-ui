import { Chess } from 'chess.js';

export interface BoardHtmlOptions {
	orientation?: 'white' | 'black';
	highlights?: string[];
	size?: number;
}

const FILES = 'abcdefgh';
const WHITE_GLYPHS: Record<string, string> = {
	p: '♙',
	n: '♘',
	b: '♗',
	r: '♖',
	q: '♕',
	k: '♔'
};
const BLACK_GLYPHS: Record<string, string> = {
	p: '♟',
	n: '♞',
	b: '♝',
	r: '♜',
	q: '♛',
	k: '♚'
};

function escapeAttribute(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

/**
 * Render a self-contained mini chess board as HTML. The FEN is validated with
 * chess.js, so the generated markup only contains trusted piece and square
 * data. The chat sanitises the result again before rendering.
 */
export function boardHtml(fen: string, options: BoardHtmlOptions = {}): string {
	const chess = new Chess(fen);
	const board = chess.board();
	const size = Math.min(480, Math.max(160, Math.round(options.size ?? 240)));
	const orientation = options.orientation ?? 'white';
	const highlights = new Set<string>();
	for (const value of options.highlights ?? []) {
		if (/^[a-h][1-8]$/.test(value)) {
			highlights.add(value);
		} else if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(value)) {
			highlights.add(value.slice(0, 2));
			highlights.add(value.slice(2, 4));
		}
	}
	const rows = orientation === 'white' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
	const files = orientation === 'white' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
	const glyphSize = Math.round(size / 9.5);
	const cells: string[] = [];

	for (const row of rows) {
		for (const file of files) {
			const rank = 7 - row;
			const square = `${FILES[file]}${rank + 1}`;
			const piece = board[row][file];
			const light = (file + rank) % 2 === 1;
			const background = light ? '#f0d9b5' : '#b58863';
			const highlight = highlights.has(square) ? 'box-shadow: inset 0 0 0 3px #facc15;' : '';
			const glyph = piece
				? piece.color === 'w'
					? WHITE_GLYPHS[piece.type]
					: BLACK_GLYPHS[piece.type]
				: '';
			const color = piece?.color === 'w' ? '#fff' : '#111';
			const shadow =
				piece?.color === 'w' ? 'text-shadow: 0 0 1px #000, 0 1px 2px rgba(0,0,0,.8);' : '';

			cells.push(
				`<div data-square="${square}" style="background:${background};display:flex;align-items:center;justify-content:center;font-size:${glyphSize}px;line-height:1;color:${color};${shadow}${highlight}">${glyph}</div>`
			);
		}
	}

	const turn = chess.turn() === 'w' ? 'White to move' : 'Black to move';
	const rankLabels = (orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8])
		.map((rank) => `<span>${rank}</span>`)
		.join('');
	const fileLabels = (orientation === 'white' ? [...FILES] : [...FILES].reverse())
		.map((file) => `<span>${file}</span>`)
		.join('');

	return `<figure data-testid="mini-board" data-fen="${escapeAttribute(fen)}" aria-label="Chess board" style="margin:0.5rem 0;max-width:${size}px;width:100%;"><div style="display:grid;grid-template-columns:1.1em 1fr;grid-template-rows:1fr 1.1em;align-items:stretch;"><div style="display:grid;grid-template-rows:repeat(8,1fr);align-items:center;font-size:0.6rem;color:#6b7280;text-align:center;">${rankLabels}</div><div style="display:grid;grid-template-columns:repeat(8,1fr);aspect-ratio:1;overflow:hidden;border-radius:0.5rem;border:1px solid rgba(0,0,0,.25);">${cells.join('')}</div><div></div><div style="display:grid;grid-template-columns:repeat(8,1fr);font-size:0.6rem;color:#6b7280;text-align:center;">${fileLabels}</div></div><figcaption style="margin-top:0.25rem;font-size:0.7rem;line-height:1.25;color:#6b7280;">${turn} · <code style="word-break:break-all;">${escapeAttribute(fen)}</code></figcaption></figure>`;
}
