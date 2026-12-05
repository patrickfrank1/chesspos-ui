/**
 * The v1 chess-motif catalogue and its flat channel expansion.
 *
 * This is a TypeScript port of the reference schema in
 * `chesspos/src/dataset/motifs.py`. The catalogue is defined in
 * `docs/plan/plan_motif_supervised_bottleneck.md`.
 */

export type Side = 'w' | 'b';
export type MotifKind = 'binary' | 'count' | 'numeric' | 'categorical' | 'ordinal';
export type MotifScope = 'per_colour' | 'global';
export type MotifTier = 'core' | 'extended';

export interface MotifSpec {
	readonly id: string;
	readonly name: string;
	readonly kind: MotifKind;
	readonly scope: MotifScope;
	readonly cardinality: number;
	readonly tier: MotifTier;
	readonly heldOut: boolean;
}

export interface MotifChannel {
	readonly motifId: string;
	readonly name: string;
	readonly kind: MotifKind;
	readonly scope: MotifScope;
	readonly side: Side | null;
	readonly component: number;
	readonly cardinality: number;
}

interface MotifOptions {
	cardinality?: number;
	tier?: MotifTier;
	heldOut?: boolean;
}

function pc(id: string, name: string, kind: MotifKind, options: MotifOptions = {}): MotifSpec {
	return Object.freeze({
		id,
		name,
		kind,
		scope: 'per_colour',
		cardinality: options.cardinality ?? 1,
		tier: options.tier ?? 'core',
		heldOut: options.heldOut ?? false
	});
}

function g(id: string, name: string, kind: MotifKind, options: MotifOptions = {}): MotifSpec {
	return Object.freeze({
		id,
		name,
		kind,
		scope: 'global',
		cardinality: options.cardinality ?? 1,
		tier: options.tier ?? 'core',
		heldOut: options.heldOut ?? false
	});
}

/** The frozen v1 catalogue, in canonical channel order. */
export const MOTIFS: readonly MotifSpec[] = Object.freeze([
	// A. Material and inventory.
	pc('MAT-01', 'material_total', 'numeric'),
	g('MAT-02', 'material_balance', 'numeric'),
	pc('MAT-03', 'piece_count', 'count'),
	pc('MAT-04', 'pawn_count', 'count'),
	pc('MAT-05', 'piece_inventory', 'count', { cardinality: 6 }),
	pc('MAT-06', 'bishop_pair', 'binary', { heldOut: true }),
	pc('MAT-07', 'bishop_count', 'count'),
	pc('MAT-08', 'bishop_square_colours', 'count', { cardinality: 2, tier: 'extended' }),
	g('MAT-09', 'opposite_bishops', 'binary', { tier: 'extended' }),
	g('MAT-10', 'same_coloured_bishops', 'binary', { tier: 'extended' }),
	pc('MAT-11', 'knight_count', 'count'),
	pc('MAT-12', 'rook_count', 'count'),
	pc('MAT-13', 'queen_count', 'count'),
	pc('MAT-14', 'major_count', 'count'),
	pc('MAT-15', 'minor_count', 'count'),
	pc('MAT-16', 'exchange_imbalance', 'categorical', { cardinality: 3, tier: 'extended' }),
	pc('MAT-17', 'queen_present', 'binary'),
	pc('MAT-18', 'material_ratio', 'numeric', { tier: 'extended' }),
	pc('MAT-19', 'material_kingside', 'numeric', { tier: 'extended' }),
	pc('MAT-20', 'material_queenside', 'numeric', { tier: 'extended' }),
	pc('MAT-21', 'extra_queen', 'binary', { tier: 'extended' }),
	g('MAT-22', 'total_pieces', 'count'),
	pc('KIN-01', 'king_attacked', 'binary'),
	pc('KIN-02', 'king_attacker_count', 'count'),
	pc('KIN-03', 'king_attack_weight', 'numeric', { tier: 'extended' }),
	pc('KIN-04', 'king_attackers_by_type', 'count', { cardinality: 5, tier: 'extended' }),
	pc('KIN-05', 'double_check', 'binary', { tier: 'extended' }),
	pc('KIN-06', 'own_pieces_near_king', 'count'),
	pc('KIN-07', 'enemy_pieces_near_king', 'count'),
	pc('KIN-08', 'king_ring_occupied', 'count'),
	pc('KIN-09', 'king_ring_attacked', 'count'),
	pc('KIN-10', 'king_ring_defended', 'count'),
	pc('KIN-11', 'king_ring_pawn_defended', 'count', { tier: 'extended' }),
	pc('KIN-12', 'king_ring_holes', 'count', { tier: 'extended' }),
	pc('KIN-13', 'king_shield_pawns', 'count'),
	pc('KIN-14', 'king_shield_gaps', 'count', { tier: 'extended' }),
	pc('KIN-15', 'king_castled', 'binary'),
	pc('KIN-16', 'king_on_home_square', 'binary'),
	pc('KIN-17', 'king_centralised', 'binary'),
	pc('KIN-18', 'king_on_edge', 'binary'),
	pc('KIN-19', 'king_side_of_board', 'categorical', { cardinality: 2 }),
	g('KIN-20', 'king_opposition', 'binary', { tier: 'extended' }),
	g('KIN-21', 'king_distance', 'count'),
	pc('KIN-22', 'king_file_open', 'binary', { tier: 'extended' }),
	pc('KIN-23', 'king_file_semi_open', 'binary', { tier: 'extended' }),
	pc('KIN-24', 'king_file_pawn', 'binary', { tier: 'extended' }),
	pc('KIN-25', 'rook_on_king_file', 'binary', { tier: 'extended' }),
	pc('KIN-26', 'enemy_heavy_on_king_file', 'binary', { tier: 'extended' }),
	pc('KIN-27', 'king_escape_squares', 'count'),
	pc('KIN-28', 'king_mobility', 'count', { tier: 'extended' }),
	pc('KIN-29', 'queen_near_king', 'binary', { tier: 'extended' }),
	pc('KIN-30', 'back_rank_weak', 'binary', { tier: 'extended', heldOut: true }),
	pc('KIN-31', 'luft', 'binary', { tier: 'extended' }),
	pc('KIN-32', 'smothered_king', 'binary', { tier: 'extended' }),
	pc('PAW-01', 'isolated_pawn_count', 'count'),
	pc('PAW-02', 'has_isolated_pawn', 'binary'),
	pc('PAW-03', 'doubled_pawn_count', 'count'),
	pc('PAW-04', 'has_doubled_pawn', 'binary'),
	pc('PAW-05', 'tripled_pawn', 'binary', { tier: 'extended' }),
	pc('PAW-06', 'backward_pawn_count', 'count', { tier: 'extended', heldOut: true }),
	pc('PAW-07', 'passed_pawn_count', 'count', { heldOut: true }),
	pc('PAW-08', 'passed_pawn_rank', 'ordinal', { cardinality: 8 }),
	pc('PAW-09', 'passed_pawn_protected', 'count', { tier: 'extended' }),
	pc('PAW-10', 'passed_pawn_blocked', 'count', { tier: 'extended' }),
	pc('PAW-11', 'candidate_passed_count', 'count', { tier: 'extended' }),
	pc('PAW-12', 'connected_pawn_count', 'count', { tier: 'extended' }),
	pc('PAW-13', 'pawn_chain_count', 'count', { tier: 'extended' }),
	pc('PAW-14', 'longest_pawn_chain', 'count'),
	pc('PAW-15', 'pawns_in_chains', 'count', { tier: 'extended' }),
	pc('PAW-16', 'pawn_islands', 'count'),
	pc('PAW-17', 'queenside_pawn_majority', 'binary', { tier: 'extended' }),
	pc('PAW-18', 'kingside_pawn_majority', 'binary', { tier: 'extended' }),
	pc('PAW-19', 'central_pawns', 'count'),
	pc('PAW-20', 'central_pawn_duo', 'binary', { tier: 'extended' }),
	pc('PAW-21', 'pawns_in_centre', 'count'),
	pc('PAW-22', 'advanced_pawns', 'count'),
	pc('PAW-23', 'pawn_on_7th', 'count'),
	pc('PAW-24', 'pawn_on_6th', 'count', { tier: 'extended' }),
	pc('PAW-25', 'edge_pawns', 'count', { tier: 'extended' }),
	pc('PAW-26', 'pawn_tension', 'count', { tier: 'extended' }),
	pc('PAW-27', 'hanging_pawn_duo', 'binary', { tier: 'extended' }),
	pc('PAW-28', 'pawn_weakness_count', 'count'),
	pc('PAW-29', 'hole_count', 'count', { tier: 'extended' }),
	pc('PAW-30', 'outpost_pawn', 'binary', { tier: 'extended' }),
	pc('PAW-31', 'pawn_break', 'binary', { tier: 'extended' }),
	pc('PAW-32', 'pawn_storm', 'count', { tier: 'extended' }),
	pc('PAW-33', 'pawn_colour_majority', 'count', { cardinality: 2, tier: 'extended' }),
	pc('PAW-34', 'doubled_isolated_pawn', 'count', { tier: 'extended' }),
	pc('PAW-35', 'pawn_blocking_bishop', 'count', { tier: 'extended' }),
	pc('ACT-01', 'undeveloped_minors', 'count'),
	pc('ACT-02', 'undeveloped_knights', 'count'),
	pc('ACT-03', 'undeveloped_bishops', 'count'),
	pc('ACT-04', 'developed_minors', 'count'),
	pc('ACT-05', 'knight_on_edge', 'binary'),
	pc('ACT-06', 'knight_on_rim', 'binary'),
	pc('ACT-07', 'knight_own_third_rank', 'binary'),
	pc('ACT-08', 'knight_centralised', 'binary'),
	pc('ACT-09', 'knight_outpost', 'binary'),
	pc('ACT-10', 'knight_outpost_enemy_half', 'binary', { tier: 'extended' }),
	pc('ACT-11', 'knight_attacks_two_plus', 'count'),
	pc('ACT-12', 'knight_attacks_two_valuable', 'count', { tier: 'extended' }),
	pc('ACT-13', 'knight_attacked_value', 'numeric', { tier: 'extended' }),
	pc('ACT-14', 'knight_fork', 'binary', { tier: 'extended' }),
	pc('ACT-15', 'piece_mobility', 'count', { cardinality: 6 }),
	pc('ACT-16', 'total_mobility', 'count'),
	pc('ACT-17', 'rook_open_file', 'count'),
	pc('ACT-18', 'rook_semi_open_file', 'count'),
	pc('ACT-19', 'rook_controls_open_file', 'count', { tier: 'extended' }),
	pc('ACT-20', 'rook_on_7th', 'count'),
	pc('ACT-21', 'rooks_doubled', 'count', { tier: 'extended' }),
	pc('ACT-22', 'rooks_connected', 'binary', { tier: 'extended' }),
	pc('ACT-23', 'rook_behind_passed_pawn', 'binary', { tier: 'extended' }),
	pc('ACT-24', 'rook_opposite_king', 'binary', { tier: 'extended' }),
	pc('ACT-25', 'bishop_long_diagonal', 'binary', { tier: 'extended', heldOut: true }),
	pc('ACT-26', 'bishop_fianchetto', 'binary', { tier: 'extended' }),
	pc('ACT-27', 'bishop_outside_pawn_chain', 'binary', { tier: 'extended' }),
	pc('ACT-28', 'bishop_good', 'binary', { tier: 'extended' }),
	pc('ACT-29', 'bishop_bad', 'binary', { tier: 'extended' }),
	pc('ACT-30', 'piece_on_home_square', 'count', { tier: 'extended' }),
	pc('ACT-31', 'queen_developed', 'binary', { tier: 'extended' }),
	pc('ACT-32', 'piece_trapped', 'count', { tier: 'extended' }),
	pc('ACT-33', 'pieces_in_enemy_half', 'count'),
	pc('ACT-34', 'pieces_undefended', 'count', { tier: 'extended' }),
	pc('ACT-35', 'defended_pieces', 'count', { tier: 'extended' }),
	pc('ACT-36', 'battery', 'count', { tier: 'extended' }),
	pc('ACT-37', 'avg_distance_to_enemy_king', 'numeric', { tier: 'extended' }),
	g('LIN-01', 'open_files', 'count'),
	pc('LIN-02', 'half_open_files', 'count'),
	g('LIN-03', 'closed_files', 'count', { tier: 'extended' }),
	pc('LIN-04', 'open_file_control', 'count', { tier: 'extended' }),
	pc('LIN-05', 'heavy_on_open_file', 'count', { tier: 'extended' }),
	g('LIN-06', 'open_diagonals', 'count', { tier: 'extended' }),
	pc('LIN-07', 'bishop_diagonal_open', 'count', { tier: 'extended' }),
	pc('LIN-08', 'colour_complex_control', 'count', { cardinality: 2, tier: 'extended' }),
	pc('LIN-09', 'weak_colour_complex', 'binary', { tier: 'extended' }),
	pc('LIN-10', 'outpost_squares', 'count', { tier: 'extended' }),
	pc('LIN-11', 'max_attackers_on_square', 'count'),
	pc('LIN-12', 'max_defenders_on_square', 'count', { tier: 'extended' }),
	pc('LIN-13', 'max_net_attackers', 'numeric', { tier: 'extended' }),
	pc('LIN-14', 'squares_with_2plus_attackers', 'count'),
	pc('LIN-15', 'squares_with_3plus_attackers', 'count', { tier: 'extended' }),
	g('LIN-16', 'contested_squares', 'count', { tier: 'extended' }),
	pc('LIN-17', 'controlled_squares', 'count'),
	pc('LIN-18', 'pins', 'count'),
	pc('LIN-19', 'pins_to_king', 'count'),
	pc('LIN-20', 'pins_to_queen', 'count', { tier: 'extended' }),
	pc('LIN-21', 'skewers', 'count', { tier: 'extended' }),
	pc('LIN-22', 'xray_attacks', 'count', { tier: 'extended', heldOut: true }),
	pc('LIN-23', 'line_to_enemy_king', 'count', { tier: 'extended' }),
	pc('LIN-24', 'discovered_check_potential', 'binary', { tier: 'extended' }),
	pc('LIN-25', 'back_rank_control', 'binary', { tier: 'extended' }),
	pc('LIN-26', 'seventh_rank_control', 'binary', { tier: 'extended' }),
	g('TAC-01', 'legal_moves', 'count'),
	g('TAC-02', 'captures', 'count'),
	g('TAC-03', 'checks', 'count'),
	g('TAC-04', 'mate_in_1', 'binary'),
	g('TAC-05', 'best_capture_value', 'count'),
	pc('TAC-06', 'en_prise_pieces', 'count'),
	pc('TAC-07', 'hanging_pieces', 'count'),
	pc('TAC-08', 'attacked_pieces', 'count'),
	pc('TAC-09', 'attacked_queen', 'binary', { tier: 'extended' }),
	pc('TAC-10', 'attacked_rook', 'binary', { tier: 'extended' }),
	pc('TAC-11', 'attacked_minor', 'binary', { tier: 'extended' }),
	pc('TAC-12', 'attacked_pawns', 'count', { tier: 'extended' }),
	pc('TAC-13', 'defended_under_attack', 'count', { tier: 'extended' }),
	pc('TAC-14', 'forks', 'count', { tier: 'extended' }),
	pc('TAC-15', 'double_attacks', 'count', { tier: 'extended' }),
	pc('TAC-16', 'discovered_attacks', 'count', { tier: 'extended' }),
	pc('TAC-17', 'overloaded_defenders', 'count', { tier: 'extended', heldOut: true }),
	pc('TAC-18', 'threats', 'count'),
	pc('TAC-19', 'threat_balance', 'numeric', { tier: 'extended' }),
	g('TAC-21', 'exchange_available', 'binary', { tier: 'extended' }),
	g('TAC-22', 'promotion_available', 'binary', { tier: 'extended' }),
	g('TAC-23', 'check_evasions', 'count', { tier: 'extended' }),
	g('TAC-24', 'zugzwang_suspect', 'binary', { tier: 'extended' }),
	pc('SPA-01', 'centre_control', 'count'),
	pc('SPA-02', 'centre_occupancy', 'count', { heldOut: true }),
	pc('SPA-03', 'centre_pawn_count', 'count'),
	pc('SPA-04', 'space', 'count'),
	g('SPA-05', 'space_advantage', 'numeric', { tier: 'extended' }),
	pc('SPA-06', 'pieces_in_enemy_half', 'count'),
	pc('SPA-07', 'penetration', 'count', { tier: 'extended' }),
	pc('SPA-08', 'kingside_pieces', 'count', { tier: 'extended' }),
	pc('SPA-09', 'queenside_pieces', 'count', { tier: 'extended' }),
	pc('SPA-10', 'kingside_attackers', 'count', { tier: 'extended' }),
	pc('SPA-11', 'distance_king_to_centre', 'count', { tier: 'extended' }),
	pc('SPA-12', 'distance_queen_to_enemy_king', 'count', { tier: 'extended' }),
	pc('SPA-13', 'compactness', 'numeric', { tier: 'extended' }),
	pc('SPA-14', 'rank_distribution', 'count', { cardinality: 8, tier: 'extended' }),
	g('STA-01', 'turn', 'categorical', { cardinality: 2 }),
	g('STA-02', 'castling_rights', 'categorical', { cardinality: 16 }),
	g('STA-03', 'en_passant', 'categorical', { cardinality: 17 }),
	g('STA-04', 'phase', 'categorical', { cardinality: 3 }),
	g('STA-05', 'in_check', 'binary', { heldOut: true }),
	g('STA-06', 'checkmate', 'binary', { tier: 'extended' }),
	g('STA-07', 'stalemate', 'binary', { tier: 'extended' }),
	g('STA-08', 'insufficient_material', 'binary', { tier: 'extended' }),
	g('STA-09', 'game_over', 'binary', { tier: 'extended' }),
	g('END-01', 'endgame_type', 'categorical', { cardinality: 10, tier: 'extended' }),
	g('END-02', 'pawnless', 'binary', { tier: 'extended' }),
	g('END-03', 'only_kings', 'binary', { tier: 'extended' }),
	g('END-04', 'minor_endgame', 'binary', { tier: 'extended' }),
	g('END-05', 'rook_endgame', 'binary', { tier: 'extended', heldOut: true }),
	g('END-06', 'queen_endgame', 'binary', { tier: 'extended' }),
	g('END-07', 'opposite_bishops_endgame', 'binary', { tier: 'extended' }),
	g('END-08', 'passed_pawn_race', 'binary', { tier: 'extended' }),
	pc('END-09', 'king_activity', 'count', { tier: 'extended' }),
	g('END-10', 'pawn_race_tempo', 'binary', { tier: 'extended' })
]);

function nComponents(motif: MotifSpec): number {
	return motif.kind === 'categorical' || motif.kind === 'ordinal' ? 1 : motif.cardinality;
}

function expandMotif(motif: MotifSpec): MotifChannel[] {
	const channels: MotifChannel[] = [];
	const components = nComponents(motif);
	if (motif.scope === 'per_colour') {
		for (const side of ['w', 'b'] as const) {
			const sideName = side === 'w' ? 'white' : 'black';
			for (let component = 0; component < components; component += 1) {
				channels.push(
					Object.freeze({
						motifId: motif.id,
						name: `${motif.id}:${motif.name}:${sideName}:${component}`,
						kind: motif.kind,
						scope: motif.scope,
						side,
						component,
						cardinality: motif.cardinality
					})
				);
			}
		}
	} else {
		for (let component = 0; component < components; component += 1) {
			channels.push(
				Object.freeze({
					motifId: motif.id,
					name: `${motif.id}:${motif.name}:global:${component}`,
					kind: motif.kind,
					scope: motif.scope,
					side: null,
					component,
					cardinality: motif.cardinality
				})
			);
		}
	}
	return channels;
}

/** A versioned, hashable expansion of the motif catalogue. */
export class MotifSchema {
	readonly version: number;
	readonly motifs: readonly MotifSpec[];
	readonly motifsById: ReadonlyMap<string, MotifSpec>;
	readonly channels: readonly MotifChannel[];
	readonly nFeatures: number;
	readonly featureNames: readonly string[];
	readonly heldOutIds: ReadonlySet<string>;
	private readonly offsets: ReadonlyMap<string, number>;

	constructor(version: number, motifs: readonly MotifSpec[]) {
		this.version = version;
		this.motifs = Object.freeze([...motifs]);
		this.motifsById = new Map(this.motifs.map((motif) => [motif.id, motif]));

		const channels: MotifChannel[] = [];
		const offsets = new Map<string, number>();
		for (const motif of this.motifs) {
			offsets.set(motif.id, channels.length);
			channels.push(...expandMotif(motif));
		}
		this.channels = Object.freeze(channels);
		this.offsets = offsets;
		this.nFeatures = channels.length;
		this.featureNames = Object.freeze(channels.map((channel) => channel.name));
		this.heldOutIds = new Set(
			this.motifs.filter((motif) => motif.heldOut).map((motif) => motif.id)
		);
	}

	/**
	 * Return the flat index for a motif, side and component.
	 *
	 * Per-colour motifs require a side; global motifs reject one. Components
	 * beyond a row's cardinality are rejected.
	 */
	index(motifId: string, side?: Side | null, component = 0): number {
		const motif = this.motifsById.get(motifId);
		if (!motif) throw new Error(`Unknown motif id: ${motifId}`);

		if (motif.scope === 'per_colour') {
			if (side !== 'w' && side !== 'b') {
				throw new Error(`Motif "${motifId}" is per-colour; pass "w" or "b"`);
			}
		} else if (side !== undefined && side !== null) {
			throw new Error(`Motif "${motifId}" is global; do not pass a side`);
		}

		const components = nComponents(motif);
		if (!Number.isInteger(component) || component < 0 || component >= components) {
			throw new Error(`Motif "${motifId}" has ${components} component(s); got ${component}`);
		}

		const offset = this.offsets.get(motifId);
		if (offset === undefined) throw new Error(`Motif "${motifId}" has no offset`);
		if (motif.scope === 'per_colour') {
			return offset + (side === 'w' ? 0 : components) + component;
		}
		return offset + component;
	}

	/** Serialise the schema for documentation, fixtures and checkpoints. */
	toJSON(): {
		version: number;
		motifs: Array<{
			id: string;
			name: string;
			kind: MotifKind;
			scope: MotifScope;
			cardinality: number;
			tier: MotifTier;
			held_out: boolean;
		}>;
	} {
		return {
			version: this.version,
			motifs: this.motifs.map((motif) => ({
				id: motif.id,
				name: motif.name,
				kind: motif.kind,
				scope: motif.scope,
				cardinality: motif.cardinality,
				tier: motif.tier,
				held_out: motif.heldOut
			}))
		};
	}
}

/** Return the frozen v1 schema. */
export function defaultMotifSchema(): MotifSchema {
	return new MotifSchema(1, MOTIFS);
}
