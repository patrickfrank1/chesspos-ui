export type SearchMode = 'ann' | 'exact' | 'hybrid';
export type SearchGroupBy = 'position' | 'game';
export type NameMatch = 'exact' | 'prefix' | 'contains';

export interface SearchQueryInput {
	fen: string;
}

export interface HybridOptions {
	motif_strength: number;
	motif_weights: Record<string, number>;
	piece_strength: number;
	square_weights: number[];
	piece_type_weights: Record<string, number>;
}

export interface SteeringInput {
	key: string;
	strength: number;
}

export interface AnnOptions {
	nprobes: number;
	refine_factor: number | null;
	exact: boolean;
}

export interface PositionFilterInput {
	min_elo?: number;
	max_elo?: number;
	min_year?: number;
	max_year?: number;
	min_date?: string;
	max_date?: string;
	result?: string;
	split?: string;
	min_ply?: number;
	max_ply?: number;
	min_pieces?: number;
	max_pieces?: number;
	exclude_game_id?: string;
}

export interface GameFilterInput {
	game_ids?: string[];
	header_ids?: string[];
	white?: string;
	black?: string;
	player?: string;
	name_match?: NameMatch;
	min_elo?: number;
	max_elo?: number;
	min_white_elo?: number;
	max_white_elo?: number;
	min_black_elo?: number;
	max_black_elo?: number;
	min_year?: number;
	max_year?: number;
	min_date?: string;
	max_date?: string;
	result?: string;
	split?: string;
	eco?: string;
	event?: string;
	site?: string;
	round?: string;
	source_id?: number;
	min_plies?: number;
	max_plies?: number;
	min_moves?: number;
	max_moves?: number;
}

export interface FiltersInput {
	position: PositionFilterInput;
	game: GameFilterInput;
}

export interface PositionSearchRequest {
	query: SearchQueryInput;
	limit: number;
	candidate_limit: number;
	group_by: SearchGroupBy;
	hybrid: HybridOptions;
	steering: SteeringInput[];
	ann: AnnOptions;
	filters: FiltersInput;
	cursor?: string | null;
}

export interface SearchDatasetInfo {
	snapshot_version: string;
	schema_version: number;
	checkpoint_sha256?: string;
	model_version?: string;
	feature_schema_version?: string;
}

export interface SearchPositionInfo {
	game_id: string;
	ply: number;
	fen: string;
	position_hash: string;
	n_pieces: number;
	white_elo: number;
	black_elo: number;
	year: number;
	utc_date: string;
	result: string;
	split: string;
}

export interface SearchGameInfo {
	game_id: string;
	white: string;
	black: string;
	white_elo: number;
	black_elo: number;
	result: string;
	utc_date: string;
	year: number;
	event: string;
	site: string;
	round: string;
	eco: string;
	eco_id: number;
	n_plies: number;
	split: string;
	source_id: number;
}

export interface SearchScores {
	semantic: number;
	motif: number;
	piece: number;
	final: number;
}

export interface SearchExplanations {
	matched_motifs: string[];
	motif_scores: Record<string, number>;
}

export interface SearchResult {
	rank: number;
	position?: SearchPositionInfo;
	best_position?: SearchPositionInfo;
	game: SearchGameInfo;
	match_count?: number;
	scores: SearchScores;
	explanations: SearchExplanations;
}

export interface SearchQueryResult {
	fen: string;
	position_hash: string;
	packed_position?: string;
	steering: {
		key: string;
		vector_id: string;
		code: string;
		name?: string;
		kind?: string;
		representation?: string;
		strength: number;
		description?: string;
	}[];
}

export interface SearchTiming {
	parse?: number;
	inference?: number;
	ann?: number;
	metadata?: number;
	rerank?: number;
	total?: number;
	[key: string]: number | undefined;
}

export interface PositionSearchResponse {
	dataset?: SearchDatasetInfo;
	query: SearchQueryResult;
	group_by: SearchGroupBy;
	count: number;
	candidate_count: number;
	reranked: boolean;
	results: SearchResult[];
	next_cursor: string | null;
	timing_ms?: SearchTiming;
}

export interface ActiveMotif {
	id: string;
	name: string;
	kind: string;
	family?: string;
	channels?: number;
	weight?: number;
	description?: string;
}

export interface AnalyzeResponse {
	fen: string;
	position_hash: string;
	motifs: ActiveMotif[];
	squares?: { square: number; piece: string; weight: number }[];
	piece_types?: { key: string; label: string; weight: number }[];
}

export interface MotifCatalogItem {
	id: string;
	name: string;
	description?: string;
	kind: string;
	scope?: string;
	tier?: string;
	family?: string;
	channels?: number;
}

export interface MotifCatalogResponse {
	name?: string;
	version?: string;
	channels?: number;
	motifs: MotifCatalogItem[];
}

export interface SteeringVectorMetadata {
	vector_id: string;
	code: string;
	kind: string;
	name: string;
	description?: string;
	family?: string;
	representation?: string;
	method?: string;
	n_pos?: number;
	n_neg?: number;
	[key: string]: unknown;
}

export interface SteeringCatalogResponse {
	items: SteeringVectorMetadata[];
	count: number;
	limit: number;
	next_cursor: string | null;
}

export interface GameMove {
	ply: number;
	uci: string;
	san: string;
	fen: string;
}

export interface GameDetail {
	game: SearchGameInfo & {
		moves?: GameMove[];
		header_id?: string;
		dedup_group_size?: number;
		eco_source?: string;
		book_end_ply?: number;
		start_fen?: string;
	};
}

export interface InfoResponse {
	dataset: SearchDatasetInfo;
	tables?: Record<string, unknown>;
	limits?: {
		max_search_limit?: number;
		max_candidate_limit?: number;
		max_games_limit?: number;
		max_catalog_limit?: number;
		max_filter_expansion?: number;
	};
}

export interface ProblemIssue {
	field?: string;
	code?: string;
	message?: string;
}

export interface ProblemDetails {
	title?: string;
	detail?: string;
	status?: number;
	type?: string;
	request_id?: string;
	errors?: ProblemIssue[];
}
