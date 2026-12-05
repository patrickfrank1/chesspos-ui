import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { Chess } from 'chess.js';
import {
	isPreviewValid,
	previewPosition,
	startPreview,
	stepPreview,
	type PreviewState,
	type PvLine
} from '../lib/engine/preview.js';

const feature = await loadFeature('./pv-preview.feature');

function lineOf(moves: string): PvLine {
	return { multipv: 1, pv: moves.split(' ') };
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Preview a move in a line', ({ Given, When, Then, And }) => {
		let fen = '';
		let line: PvLine = { multipv: 1, pv: [] };
		let preview: PreviewState | null = null;

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, moves: string) => {
			line = lineOf(moves);
		});

		When('I preview move {int}', (_ctx, move: number) => {
			preview = startPreview(fen, line, move - 1);
		});

		Then('the preview is after {string}', (_ctx, san: string) => {
			expect(preview).not.toBeNull();
			if (!preview) return;
			expect(previewPosition(preview).lastMove?.san).toBe(san);
		});

		And('the preview has {int} moves', (_ctx, count: number) => {
			expect(preview?.moves).toHaveLength(count);
		});
	});

	Scenario('Step through a preview', ({ Given, When, Then, And }) => {
		let fen = '';
		let line: PvLine = { multipv: 1, pv: [] };
		let preview: PreviewState | null = null;

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, moves: string) => {
			line = lineOf(moves);
		});

		And('a preview of move {int}', (_ctx, move: number) => {
			preview = startPreview(fen, line, move - 1);
		});

		When('I step the preview forward', () => {
			preview = stepPreview(preview!, 1, [line]);
		});

		Then('the preview is after {string}', (_ctx, san: string) => {
			expect(preview).not.toBeNull();
			if (!preview) return;
			expect(previewPosition(preview).lastMove?.san).toBe(san);
		});

		When('I step the preview back', () => {
			preview = stepPreview(preview!, -1, [line]);
		});

		Then('the preview is back at {string}', (_ctx, san: string) => {
			expect(preview).not.toBeNull();
			if (!preview) return;
			expect(previewPosition(preview).lastMove?.san).toBe(san);
		});
	});

	Scenario('Keep a preview while the engine deepens the line', ({ Given, When, Then, And }) => {
		let fen = '';
		let line: PvLine = { multipv: 1, pv: [] };
		let preview: PreviewState | null = null;

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, moves: string) => {
			line = lineOf(moves);
		});

		And('a preview of move {int}', (_ctx, move: number) => {
			preview = startPreview(fen, line, move - 1);
		});

		When('the engine line becomes {string}', (_ctx, moves: string) => {
			line = lineOf(moves);
		});

		Then('the preview is still available', () => {
			expect(preview).not.toBeNull();
			if (!preview) return;
			expect(isPreviewValid(preview, [line])).toBe(true);
		});

		When('I step the preview forward', () => {
			preview = stepPreview(preview!, 1, [line]);
		});

		Then('the preview is after {string}', (_ctx, san: string) => {
			expect(preview).not.toBeNull();
			if (!preview) return;
			expect(previewPosition(preview).lastMove?.san).toBe(san);
		});
	});

	Scenario('Drop a preview when the engine changes the line', ({ Given, When, Then, And }) => {
		let fen = '';
		let line: PvLine = { multipv: 1, pv: [] };
		let preview: PreviewState | null = null;

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, moves: string) => {
			line = lineOf(moves);
		});

		And('a preview of move {int}', (_ctx, move: number) => {
			preview = startPreview(fen, line, move - 1);
		});

		When('the engine line becomes {string}', (_ctx, moves: string) => {
			line = lineOf(moves);
		});

		Then('the preview is no longer available', () => {
			expect(preview).not.toBeNull();
			if (!preview) return;
			expect(isPreviewValid(preview, [line])).toBe(false);
		});
	});

	Scenario('Leaving the preview returns to the position', ({ Given, When, Then, And }) => {
		let fen = '';
		let line: PvLine = { multipv: 1, pv: [] };
		let preview: PreviewState | null = null;

		Given('the starting position', () => {
			fen = new Chess().fen();
		});

		And('the engine line {string}', (_ctx, moves: string) => {
			line = lineOf(moves);
		});

		And('a preview of move {int}', (_ctx, move: number) => {
			preview = startPreview(fen, line, move - 1);
		});

		When('I step the preview back', () => {
			preview = stepPreview(preview!, -1, [line]);
		});

		Then('there is no preview', () => {
			expect(preview).toBeNull();
		});
	});
});
