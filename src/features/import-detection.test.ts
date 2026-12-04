import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { detectImport, type ImportKind } from '../lib/chess/import.js';

const feature = await loadFeature('./import-detection.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Detect a FEN', ({ Given, When, Then }) => {
		let text = '';
		let kind: ImportKind;

		Given('the import text {string}', (_ctx, value: string) => {
			text = value;
		});

		When('the import kind is detected', () => {
			kind = detectImport(text);
		});

		Then('the import kind is {string}', (_ctx, expected: ImportKind) => {
			expect(kind).toBe(expected);
		});
	});

	Scenario('Detect a PGN', ({ Given, When, Then }) => {
		let text = '';
		let kind: ImportKind;

		Given('the import text {string}', (_ctx, value: string) => {
			text = value;
		});

		When('the import kind is detected', () => {
			kind = detectImport(text);
		});

		Then('the import kind is {string}', (_ctx, expected: ImportKind) => {
			expect(kind).toBe(expected);
		});
	});

	Scenario('Detect a PGN with a header', ({ Given, When, Then }) => {
		let text = '';
		let kind: ImportKind;

		Given('the import text {string}', (_ctx, value: string) => {
			text = value;
		});

		When('the import kind is detected', () => {
			kind = detectImport(text);
		});

		Then('the import kind is {string}', (_ctx, expected: ImportKind) => {
			expect(kind).toBe(expected);
		});
	});

	Scenario('Treat other text as a FEN', ({ Given, When, Then }) => {
		let text = '';
		let kind: ImportKind;

		Given('the import text {string}', (_ctx, value: string) => {
			text = value;
		});

		When('the import kind is detected', () => {
			kind = detectImport(text);
		});

		Then('the import kind is {string}', (_ctx, expected: ImportKind) => {
			expect(kind).toBe(expected);
		});
	});

	Scenario('Detect empty input', ({ Given, When, Then }) => {
		let text = '';
		let kind: ImportKind;

		Given('the import text {string}', (_ctx, value: string) => {
			text = value;
		});

		When('the import kind is detected', () => {
			kind = detectImport(text);
		});

		Then('the import kind is {string}', (_ctx, expected: ImportKind) => {
			expect(kind).toBe(expected);
		});
	});
});
