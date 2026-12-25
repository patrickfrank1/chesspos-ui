import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import {
	convertUciLineToWhite,
	formatScore,
	parseUciLine,
	scoreFromWhite,
	whiteShare,
	type Score,
	type UciEvent,
	type UciInfo
} from '../lib/engine/uci.js';

const feature = await loadFeature('./uci-protocol.feature');

function parseEvent(line: string): UciEvent {
	return parseUciLine(line);
}

function parseInfo(line: string): UciInfo {
	const event = parseEvent(line);
	if (event.type !== 'info') throw new Error(`Expected an info line, got ${event.type}`);
	return event.info;
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Parse an info line', ({ Given, When, Then, And }) => {
		let line = '';
		let info: UciInfo;

		Given('the UCI line {string}', (_ctx, value: string) => {
			line = value;
		});

		When('the line is parsed', () => {
			info = parseInfo(line);
		});

		Then('it is an info event at depth {int}', (_ctx, depth: number) => {
			expect(info.depth).toBe(depth);
		});

		And('the score is {int} centipawns', (_ctx, value: number) => {
			expect(info.score).toEqual({ kind: 'cp', value });
		});

		And('the principal variation is {string}', (_ctx, pv: string) => {
			expect(info.pv).toEqual(pv.split(' '));
		});

		And('the search has used {int} nodes', (_ctx, nodes: number) => {
			expect(info.nodes).toBe(nodes);
		});
	});

	Scenario('Read a mate score', ({ Given, When, Then }) => {
		let line = '';
		let score: Score | undefined;

		Given('the UCI line {string}', (_ctx, value: string) => {
			line = value;
		});

		When('the line is parsed', () => {
			score = parseInfo(line).score;
		});

		Then('the mate distance is {int}', (_ctx, distance: number) => {
			expect(score).toEqual({ kind: 'mate', in: distance });
		});
	});

	Scenario("Show a centipawn score from White's point of view", ({ Given, When, Then, And }) => {
		let score: Score;
		let turn: 'w' | 'b' = 'w';
		let text = '';

		Given('a centipawn score of {int}', (_ctx, value: number) => {
			score = { kind: 'cp', value };
		});

		And('it is {word} to move', (_ctx, color: string) => {
			turn = color === 'Black' ? 'b' : 'w';
		});

		When("the score is shown from White's point of view", () => {
			text = formatScore(scoreFromWhite(score, turn));
		});

		Then('it reads {string}', (_ctx, expected: string) => {
			expect(text).toBe(expected);
		});
	});

	Scenario(
		"Convert a raw UCI line to White's point of view for Black to move",
		({ Given, When, Then, And }) => {
			let line = '';
			let turn: 'w' | 'b' = 'w';
			let converted = '';

			Given('the UCI line {string}', (_ctx, value: string) => {
				line = value;
			});

			And('it is {word} to move', (_ctx, color: string) => {
				turn = color === 'Black' ? 'b' : 'w';
			});

			When("the line is converted to White's point of view", () => {
				converted = convertUciLineToWhite(line, turn);
			});

			Then('the converted line is {string}', (_ctx, expected: string) => {
				expect(converted).toBe(expected);
			});
		}
	);

	Scenario("Show a mate score from White's point of view", ({ Given, When, Then, And }) => {
		let score: Score;
		let turn: 'w' | 'b' = 'w';
		let text = '';

		Given('a mate score of {int}', (_ctx, value: number) => {
			score = { kind: 'mate', in: value };
		});

		And('it is {word} to move', (_ctx, color: string) => {
			turn = color === 'Black' ? 'b' : 'w';
		});

		When("the score is shown from White's point of view", () => {
			text = formatScore(scoreFromWhite(score, turn));
		});

		Then('it reads {string}', (_ctx, expected: string) => {
			expect(text).toBe(expected);
		});
	});

	Scenario('Share the evaluation bar', ({ Given, When, Then }) => {
		let score: Score;
		let share = 0;

		Given('a centipawn score of {int}', (_ctx, value: number) => {
			score = { kind: 'cp', value };
		});

		When('the white share is computed', () => {
			share = whiteShare(score);
		});

		Then('the white share is {int} percent', (_ctx, percent: number) => {
			expect(Math.round(share * 100)).toBe(percent);
		});
	});

	Scenario('A mate fills the evaluation bar', ({ Given, When, Then }) => {
		let score: Score;
		let share = 0;

		Given('a mate score of {int}', (_ctx, value: number) => {
			score = { kind: 'mate', in: value };
		});

		When('the white share is computed', () => {
			share = whiteShare(score);
		});

		Then('the white share is {int} percent', (_ctx, percent: number) => {
			expect(Math.round(share * 100)).toBe(percent);
		});
	});

	Scenario("Read Leela's extra statistics", ({ Given, When, Then, And }) => {
		let line = '';
		let info: UciInfo;

		Given('the UCI line {string}', (_ctx, value: string) => {
			line = value;
		});

		When('the line is parsed', () => {
			info = parseInfo(line);
		});

		Then('the WDL is {int} {int} {int}', (_ctx, win: number, draw: number, loss: number) => {
			expect(info.wdl).toEqual({ win, draw, loss });
		});

		And('there are {int} tablebase hits', (_ctx, hits: number) => {
			expect(info.tbhits).toBe(hits);
		});

		And('the moves left estimate is {int}', (_ctx, moves: number) => {
			expect(info.movesleft).toBe(moves);
		});

		And('the EPS is {string}', (_ctx, eps: string) => {
			expect(info.eps).toBe(Number(eps));
		});
	});

	Scenario('Read the engine options', ({ Given, When, Then, And }) => {
		let line = '';
		let event: UciEvent;

		Given('the UCI line {string}', (_ctx, value: string) => {
			line = value;
		});

		When('the line is parsed', () => {
			event = parseEvent(line);
		});

		Then('it is a {string} option of type {string}', (_ctx, name: string, type: string) => {
			expect(event.type).toBe('option');
			if (event.type !== 'option') return;
			expect(event.option.name).toBe(name);
			expect(event.option.type).toBe(type);
		});

		And('its range is {int} to {int}', (_ctx, min: number, max: number) => {
			if (event.type !== 'option') throw new Error('Expected an option');
			expect(event.option.min).toBe(min);
			expect(event.option.max).toBe(max);
		});
	});

	Scenario('Read a best move', ({ Given, When, Then }) => {
		let line = '';
		let event: UciEvent;

		Given('the UCI line {string}', (_ctx, value: string) => {
			line = value;
		});

		When('the line is parsed', () => {
			event = parseEvent(line);
		});

		Then('it is a best move of {string}', (_ctx, move: string) => {
			expect(event).toEqual({ type: 'bestmove', move });
		});
	});
});
