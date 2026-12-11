import { describeFeature, loadFeature, type StepTest } from '@amiceli/vitest-cucumber';
import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import {
	defaultMotifSchema,
	extractFeatures,
	extractMotifRecord,
	type MotifSchema,
	type Side
} from '../lib/motifs/index.js';

const feature = await loadFeature('./motif-features.feature');

interface GoldenPosition {
	name: string;
	fen: string;
	values: number[];
}

interface GoldenFixture {
	schemaVersion: number;
	nFeatures: number;
	featureNames: string[];
	heldOutIds: string[];
	positions: GoldenPosition[];
}

interface MotifTableRow {
	id: string;
	side: string;
	component: string;
	value: string;
}

const EXPECTED_HELD_OUT = [
	'ACT-25',
	'END-05',
	'KIN-30',
	'LIN-22',
	'MAT-06',
	'PAW-06',
	'PAW-07',
	'SPA-02',
	'STA-05',
	'TAC-17'
];

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function sideFromWord(word: string): Side {
	if (word === 'White') return 'w';
	if (word === 'Black') return 'b';
	throw new Error(`Unknown side: ${word}`);
}

describeFeature(feature, ({ Scenario }) => {
	let schema: MotifSchema = defaultMotifSchema();
	let fen = '';
	let values: Float32Array = new Float32Array();

	function positionScenario({ Given, When, Then }: StepTest) {
		Given('the position {string}', (_ctx, position: string) => {
			fen = position;
		});

		When('the motif features are extracted', () => {
			values = extractFeatures(fen, schema);
		});

		Then('the motif values are:', (_ctx, table: MotifTableRow[]) => {
			for (const row of table) {
				const expected = Number(row.value);
				const component = Number(row.component ?? 0);
				if (row.side === 'global') {
					expect(values[schema.index(row.id)]).toBeCloseTo(expected, 5);
				} else {
					expect(values[schema.index(row.id, sideFromWord(row.side), component)]).toBeCloseTo(
						expected,
						5
					);
				}
			}
		});
	}

	Scenario('Expand the motif schema into channels', ({ Given, Then, And }) => {
		Given('the default motif schema', () => {
			schema = defaultMotifSchema();
		});

		Then('the schema has {int} channels', (_ctx, count: number) => {
			expect(schema.nFeatures).toBe(count);
			expect(schema.featureNames).toHaveLength(count);
		});

		And('the channel names are unique', () => {
			expect(new Set(schema.featureNames).size).toBe(schema.featureNames.length);
		});

		And('the held-out motifs are the expected ten', () => {
			expect([...schema.heldOutIds].sort()).toEqual(EXPECTED_HELD_OUT);
		});

		And('the motif ids cover every family', () => {
			const families = new Set(schema.motifs.map((motif) => motif.id.split('-')[0]));
			expect([...families].sort()).toEqual([
				'ACT',
				'END',
				'KIN',
				'LIN',
				'MAT',
				'PAW',
				'SPA',
				'STA',
				'TAC'
			]);
			expect(schema.motifs.some((motif) => motif.id === 'TAC-20')).toBe(false);
		});
	});

	Scenario('Describe every motif', ({ Given, Then }) => {
		Given('the default motif schema', () => {
			schema = defaultMotifSchema();
		});

		Then('every motif has a non-empty description', () => {
			for (const motif of schema.motifs) {
				expect(motif.description.trim(), motif.id).not.toBe('');
				expect(motif.description, motif.id).not.toBe(motif.name);
			}
		});
	});

	Scenario('Describe the starting position', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect pawn structure weaknesses', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect castling, bishop pairs and shield pawns', (steps) => {
		positionScenario(steps);
	});

	Scenario('Classify endgames', (steps) => {
		positionScenario(steps);
	});

	Scenario('Classify a bare opposite-bishops endgame', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect checkmate', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect stalemate', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect mate in one', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect en passant', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect pins', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect knight forks', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect back-rank weakness', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect luft defending the back rank', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect backward pawns', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect a bishop on a clear long diagonal', (steps) => {
		positionScenario(steps);
	});

	Scenario('Reject a bishop on a blocked long diagonal', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect x-ray attacks', (steps) => {
		positionScenario(steps);
	});

	Scenario('Detect overloaded defenders', (steps) => {
		positionScenario(steps);
	});

	Scenario('Match the reference implementation on every channel', ({ Given, When, Then, And }) => {
		let fixture: GoldenFixture;
		let extracted: Array<{ name: string; values: Float32Array }> = [];

		Given('the reference motif fixture', () => {
			fixture = JSON.parse(
				readFileSync('src/features/fixtures/motif-golden.json', 'utf8')
			) as GoldenFixture;
		});

		When('every fixture position is extracted', () => {
			extracted = fixture.positions.map((position) => ({
				name: position.name,
				values: extractFeatures(position.fen, schema)
			}));
		});

		Then('every feature matches the reference vector', () => {
			expect(fixture.schemaVersion).toBe(schema.version);
			expect(fixture.nFeatures).toBe(schema.nFeatures);
			expect(fixture.featureNames).toEqual([...schema.featureNames]);
			expect(fixture.heldOutIds).toEqual([...schema.heldOutIds].sort());

			const mismatches: string[] = [];
			for (const [index, position] of fixture.positions.entries()) {
				const actual = extracted[index].values;
				expect(actual).toHaveLength(position.values.length);
				for (let channel = 0; channel < position.values.length; channel += 1) {
					const expected = position.values[channel];
					if (Math.abs(actual[channel] - expected) > 1e-5) {
						mismatches.push(
							`${position.name}: ${schema.featureNames[channel]} expected ${expected} got ${actual[channel]}`
						);
					}
				}
			}
			expect(mismatches).toEqual([]);
		});

		And('the named motif record describes the starting position', () => {
			const record = extractMotifRecord(START_FEN);
			expect(record.turn).toBe('w');
			expect(record.motifs).toHaveLength(schema.motifs.length);

			const material = record.motifs.find((motif) => motif.id === 'MAT-01');
			expect(material?.white).toEqual([39]);
			expect(material?.black).toEqual([39]);

			const balance = record.motifs.find((motif) => motif.id === 'MAT-02');
			expect(balance?.global).toEqual([0]);

			const inventory = record.motifs.find((motif) => motif.id === 'MAT-05');
			expect(inventory?.white).toEqual([8, 2, 2, 2, 1, 1]);
		});
	});
});
