import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { boardHtml } from '../lib/llm/board-html.js';

const feature = await loadFeature('./board-html.feature');

describeFeature(feature, ({ Scenario }) => {
	let fen = '';
	let html = '';
	let error: unknown;

	Scenario('Render a board from a FEN', ({ Given, When, Then, And }) => {
		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the board HTML is rendered', () => {
			html = boardHtml(fen);
		});

		Then('the HTML contains {int} squares', (_ctx, count: number) => {
			expect(html.match(/data-square="/g)?.length ?? 0).toBe(count);
		});

		And('the HTML contains the white queen glyph', () => {
			expect(html).toContain('♕');
		});

		And('the HTML contains the black king glyph', () => {
			expect(html).toContain('♚');
		});

		And('the HTML shows {string}', (_ctx, text: string) => {
			expect(html).toContain(text);
		});

		And('the HTML contains the square {string}', (_ctx, square: string) => {
			expect(html).toContain(`data-square="${square}"`);
		});
	});

	Scenario('Distinguish white and black pieces', ({ Given, When, Then, And }) => {
		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the board HTML is rendered', () => {
			html = boardHtml(fen);
		});

		Then('the HTML contains the white pawn glyph', () => {
			expect(html).toContain('♙');
		});

		And('the HTML contains the black pawn glyph', () => {
			expect(html).toContain('♟');
		});
	});

	Scenario('Highlight the last move', ({ Given, When, Then, And }) => {
		Given('the FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the board HTML is rendered with highlights {string}', (_ctx, squares: string) => {
			html = boardHtml(fen, { highlights: squares.split(' ') });
		});

		Then('the HTML highlights {int} squares', (_ctx, count: number) => {
			expect(html.match(/box-shadow: inset 0 0 0 3px #facc15/g)?.length ?? 0).toBe(count);
		});

		And('the HTML shows {string}', (_ctx, text: string) => {
			expect(html).toContain(text);
		});
	});

	Scenario('Reject an invalid FEN', ({ Given, When, Then }) => {
		Given('the invalid FEN {string}', (_ctx, value: string) => {
			fen = value;
		});

		When('the board HTML is rendered', () => {
			try {
				html = boardHtml(fen);
			} catch (caught) {
				error = caught;
			}
		});

		Then('it fails with an invalid FEN error', () => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toMatch(/invalid fen/i);
		});
	});
});
