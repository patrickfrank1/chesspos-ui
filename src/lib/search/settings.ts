import type {
	FiltersInput,
	GameFilterInput,
	NameMatch,
	PositionFilterInput,
	PositionSearchRequest,
	SearchGroupBy,
	SearchMode,
	SteeringInput
} from './types.js';

export interface PositionSearchSettings {
	mode: SearchMode;
	count: number;
	expertMode: boolean;
	groupBy: SearchGroupBy;
	candidateLimit: number;
	ann: {
		nprobes: number;
		refineFactor: number | null;
		exact: boolean;
	};
	motifStrength: number;
	motifWeights: Record<string, number>;
	pieceStrength: number;
	squareWeights: number[];
	pieceTypeWeights: Record<string, number>;
	steering: SteeringInput[];
	filters: FiltersInput;
}

export const SEARCH_SETTINGS_KEY = 'chesspos.search.settings';

export const DEFAULT_SEARCH_SETTINGS: PositionSearchSettings = {
	mode: 'hybrid',
	count: 10,
	expertMode: false,
	groupBy: 'game',
	candidateLimit: 500,
	ann: { nprobes: 20, refineFactor: null, exact: false },
	motifStrength: 1,
	motifWeights: {},
	pieceStrength: 1,
	squareWeights: [],
	pieceTypeWeights: {},
	steering: [],
	filters: { position: {}, game: {} }
};

const SEARCH_MODES: SearchMode[] = ['ann', 'exact', 'hybrid'];
const GROUP_BY: SearchGroupBy[] = ['position', 'game'];
const NAME_MATCHES: NameMatch[] = ['exact', 'prefix', 'contains'];
const PIECE_TYPE_KEYS = [
	'white_pawn',
	'white_knight',
	'white_bishop',
	'white_rook',
	'white_queen',
	'white_king',
	'black_pawn',
	'black_knight',
	'black_bishop',
	'black_rook',
	'black_queen',
	'black_king'
];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | undefined {
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
	const number = finiteNumber(value) ?? fallback;
	return Math.min(max, Math.max(min, Math.round(number)));
}

function clampFloat(value: unknown, min: number, max: number, fallback: number): number {
	const number = finiteNumber(value) ?? fallback;
	return Math.min(max, Math.max(min, number));
}

function positiveInteger(value: unknown): number | undefined {
	const number = finiteNumber(value);
	if (number === undefined || number < 0) return undefined;
	return Math.round(number);
}

function dateString(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();
	return DATE_PATTERN.test(trimmed) ? trimmed : undefined;
}

function textValue(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();
	return trimmed ? trimmed : undefined;
}

function idList(value: unknown): string[] | undefined {
	if (Array.isArray(value)) {
		const values = value.map(textValue).filter((item): item is string => item !== undefined);
		return values.length ? values : undefined;
	}
	if (typeof value === 'string') {
		const values = value
			.split(/[\s,]+/)
			.map((item) => item.trim())
			.filter(Boolean);
		return values.length ? values : undefined;
	}
	return undefined;
}

function normalizePositionFilters(value: unknown): PositionFilterInput {
	const input = isRecord(value) ? value : {};
	const output: PositionFilterInput = {};
	for (const key of [
		'min_elo',
		'max_elo',
		'min_year',
		'max_year',
		'min_ply',
		'max_ply',
		'min_pieces',
		'max_pieces'
	] as const) {
		const parsed = positiveInteger(input[key]);
		if (parsed !== undefined) output[key] = parsed;
	}
	for (const key of ['min_date', 'max_date'] as const) {
		const parsed = dateString(input[key]);
		if (parsed !== undefined) output[key] = parsed;
	}
	for (const key of ['result', 'split', 'exclude_game_id'] as const) {
		const parsed = textValue(input[key]);
		if (parsed !== undefined) output[key] = parsed;
	}
	return output;
}

function normalizeGameFilters(value: unknown): GameFilterInput {
	const input = isRecord(value) ? value : {};
	const output: GameFilterInput = {};
	const gameIds = idList(input.game_ids);
	if (gameIds) output.game_ids = gameIds;
	const headerIds = idList(input.header_ids);
	if (headerIds) output.header_ids = headerIds;
	for (const key of [
		'white',
		'black',
		'player',
		'result',
		'split',
		'eco',
		'event',
		'site',
		'round'
	] as const) {
		const parsed = textValue(input[key]);
		if (parsed !== undefined) output[key] = parsed;
	}
	if (
		typeof input.name_match === 'string' &&
		NAME_MATCHES.includes(input.name_match as NameMatch)
	) {
		output.name_match = input.name_match as NameMatch;
	}
	for (const key of [
		'min_elo',
		'max_elo',
		'min_white_elo',
		'max_white_elo',
		'min_black_elo',
		'max_black_elo',
		'min_year',
		'max_year',
		'source_id',
		'min_plies',
		'max_plies',
		'min_moves',
		'max_moves'
	] as const) {
		const parsed = positiveInteger(input[key]);
		if (parsed !== undefined) output[key] = parsed;
	}
	for (const key of ['min_date', 'max_date'] as const) {
		const parsed = dateString(input[key]);
		if (parsed !== undefined) output[key] = parsed;
	}
	return output;
}

function normalizeFilters(value: unknown): FiltersInput {
	const input = isRecord(value) ? value : {};
	return {
		position: normalizePositionFilters(input.position),
		game: normalizeGameFilters(input.game)
	};
}

function normalizeWeightMap(value: unknown): Record<string, number> {
	if (!isRecord(value)) return {};
	const output: Record<string, number> = {};
	for (const [key, weight] of Object.entries(value)) {
		const id = key.trim();
		const number = finiteNumber(weight);
		if (!id || number === undefined) continue;
		output[id] = clampFloat(number, 0, 4, 1);
	}
	return output;
}

function normalizeSteering(value: unknown): SteeringInput[] {
	if (!Array.isArray(value)) return [];
	return value
		.flatMap((entry): SteeringInput[] => {
			if (!isRecord(entry)) return [];
			const key = textValue(entry.key);
			const strength = finiteNumber(entry.strength);
			if (!key || strength === undefined) return [];
			return [{ key, strength: clampFloat(strength, -8, 8, 1) }];
		})
		.slice(0, 16);
}

function normalizeSquareWeights(value: unknown): number[] {
	if (!Array.isArray(value) || value.length !== 64) return [];
	return value.map((item) => clampFloat(item, 0, Number.MAX_SAFE_INTEGER, 1));
}

export function normalizeSearchSettings(value: unknown): PositionSearchSettings {
	const input = isRecord(value) ? value : {};
	const rawAnn = isRecord(input.ann) ? input.ann : {};
	const defaultAnn = DEFAULT_SEARCH_SETTINGS.ann;
	const mode = SEARCH_MODES.includes(input.mode as SearchMode)
		? (input.mode as SearchMode)
		: DEFAULT_SEARCH_SETTINGS.mode;
	const groupBy = GROUP_BY.includes(input.groupBy as SearchGroupBy)
		? (input.groupBy as SearchGroupBy)
		: DEFAULT_SEARCH_SETTINGS.groupBy;
	const refineFactor = finiteNumber(rawAnn.refineFactor);

	return {
		mode,
		count: clampNumber(input.count, 1, 100, DEFAULT_SEARCH_SETTINGS.count),
		expertMode: input.expertMode === true,
		groupBy,
		candidateLimit: clampNumber(
			input.candidateLimit,
			1,
			5000,
			DEFAULT_SEARCH_SETTINGS.candidateLimit
		),
		ann: {
			nprobes: clampNumber(rawAnn.nprobes, 1, 10000, defaultAnn.nprobes),
			refineFactor:
				refineFactor === undefined || refineFactor < 1 ? null : Math.round(refineFactor),
			exact: rawAnn.exact === true
		},
		motifStrength: clampFloat(input.motifStrength, 0, 4, DEFAULT_SEARCH_SETTINGS.motifStrength),
		motifWeights: normalizeWeightMap(input.motifWeights),
		pieceStrength: clampFloat(input.pieceStrength, 0, 4, DEFAULT_SEARCH_SETTINGS.pieceStrength),
		squareWeights: normalizeSquareWeights(input.squareWeights),
		pieceTypeWeights: normalizeWeightMap(input.pieceTypeWeights),
		steering: normalizeSteering(input.steering),
		filters: normalizeFilters(input.filters)
	};
}

function defaultStorage(): (Reader & Writer) | undefined {
	return typeof localStorage === 'undefined' ? undefined : localStorage;
}

export function loadSearchSettings(
	storage: Reader | undefined = defaultStorage()
): PositionSearchSettings {
	const raw = storage?.getItem(SEARCH_SETTINGS_KEY);
	if (!raw) return normalizeSearchSettings(DEFAULT_SEARCH_SETTINGS);
	try {
		return normalizeSearchSettings(JSON.parse(raw));
	} catch {
		return normalizeSearchSettings(DEFAULT_SEARCH_SETTINGS);
	}
}

export function saveSearchSettings(
	settings: PositionSearchSettings,
	storage: Writer | undefined = defaultStorage()
): void {
	storage?.setItem(SEARCH_SETTINGS_KEY, JSON.stringify(settings));
}

/** Apply the simple mode as a preset to the expert controls. */
export function withSearchMode(
	settings: PositionSearchSettings,
	mode: SearchMode
): PositionSearchSettings {
	const hybrid = mode === 'hybrid';
	return {
		...settings,
		mode,
		ann: { ...settings.ann, exact: mode === 'exact' },
		motifStrength: hybrid ? 1 : 0,
		pieceStrength: hybrid ? 1 : 0,
		...(hybrid ? {} : { motifWeights: {}, steering: [] })
	};
}

function sanitizeFilters(filters: FiltersInput): FiltersInput {
	return {
		position: { ...filters.position },
		game: { ...filters.game }
	};
}

function mergeActiveMotifs(
	activeIds: readonly string[],
	explicit: Record<string, number>
): Record<string, number> {
	return {
		...Object.fromEntries(activeIds.map((id) => [id, 1])),
		...explicit
	};
}

function normalizeRequestFilters(filters: FiltersInput): FiltersInput {
	return normalizeFilters(filters);
}

/**
 * Convert the small UI settings (or the full expert controls) into a backend
 * search request. Active query motifs are selected for hybrid searches, then
 * explicit motif weights override them.
 */
export function buildSearchRequest(
	settings: PositionSearchSettings,
	fen: string,
	activeMotifs: readonly string[] = []
): PositionSearchRequest {
	const normalized = normalizeSearchSettings(settings);
	const hybridMode = normalized.mode === 'hybrid';

	if (!normalized.expertMode) {
		const simpleHybrid = hybridMode;
		return {
			query: { fen },
			limit: normalized.count,
			candidate_limit: 500,
			group_by: 'game',
			hybrid: {
				motif_strength: simpleHybrid ? 1 : 0,
				motif_weights: simpleHybrid ? Object.fromEntries(activeMotifs.map((id) => [id, 1])) : {},
				piece_strength: simpleHybrid ? 1 : 0,
				square_weights: [],
				piece_type_weights: {}
			},
			steering: [],
			ann: {
				nprobes: 20,
				refine_factor: null,
				exact: normalized.mode === 'exact'
			},
			filters: { position: {}, game: {} }
		};
	}

	const motifWeights = hybridMode
		? mergeActiveMotifs(activeMotifs, normalized.motifWeights)
		: normalized.motifWeights;
	const pieceTypeWeights = Object.fromEntries(
		Object.entries(normalized.pieceTypeWeights).filter(([key]) => PIECE_TYPE_KEYS.includes(key))
	);

	return {
		query: { fen },
		limit: normalized.count,
		candidate_limit: normalized.candidateLimit,
		group_by: normalized.groupBy,
		hybrid: {
			motif_strength: normalized.motifStrength,
			motif_weights: motifWeights,
			piece_strength: normalized.pieceStrength,
			square_weights: normalized.squareWeights,
			piece_type_weights: pieceTypeWeights
		},
		steering: normalized.steering,
		ann: {
			nprobes: normalized.ann.nprobes,
			refine_factor: normalized.ann.refineFactor,
			exact: normalized.ann.exact
		},
		filters: sanitizeFilters(normalizeRequestFilters(normalized.filters))
	};
}
