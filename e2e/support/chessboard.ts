import { expect, type Page } from '@playwright/test';

const pieceCodes: Record<string, string> = {
	pawn: 'p',
	knight: 'n',
	bishop: 'b',
	rook: 'r',
	queen: 'q',
	king: 'k'
};

/** The centre of a square on the rendered board. */
export async function squarePoint(page: Page, square: string) {
	const box = await page.locator(`.cm-chessboard rect[data-square="${square}"]`).boundingBox();
	if (!box) throw new Error(`Could not find the square ${square}`);
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export async function dragPiece(page: Page, from: string, to: string) {
	await page.locator('.cm-chessboard').scrollIntoViewIfNeeded();
	const start = await squarePoint(page, from);
	const end = await squarePoint(page, to);

	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(end.x, end.y, { steps: 12 });
	await page.mouse.up();
}

export async function clickSquare(page: Page, square: string) {
	await page.locator('.cm-chessboard').scrollIntoViewIfNeeded();
	const point = await squarePoint(page, square);
	await page.mouse.click(point.x, point.y);
}

export function pieceName(color: string, piece: string): string {
	const code = pieceCodes[piece];
	if (!code || (color !== 'white' && color !== 'black')) {
		throw new Error(`Unknown piece: ${color} ${piece}`);
	}
	return `${color === 'white' ? 'w' : 'b'}${code}`;
}

export async function expectPiece(page: Page, color: string, piece: string, square: string) {
	const name = pieceName(color, piece);

	await expect(
		page.locator(`.cm-chessboard .pieces g[data-piece="${name}"][data-square="${square}"]`)
	).toHaveCount(1);
}

export async function expectNoPiece(page: Page, color: string, piece: string, square: string) {
	const name = pieceName(color, piece);

	await expect(
		page.locator(`.cm-chessboard .pieces g[data-piece="${name}"][data-square="${square}"]`)
	).toHaveCount(0);
}
