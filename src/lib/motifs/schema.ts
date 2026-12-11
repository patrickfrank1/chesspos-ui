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
	readonly description: string;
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

function pc(
	id: string,
	name: string,
	description: string,
	kind: MotifKind,
	options: MotifOptions = {}
): MotifSpec {
	return Object.freeze({
		id,
		name,
		description,
		kind,
		scope: 'per_colour',
		cardinality: options.cardinality ?? 1,
		tier: options.tier ?? 'core',
		heldOut: options.heldOut ?? false
	});
}

function g(
	id: string,
	name: string,
	description: string,
	kind: MotifKind,
	options: MotifOptions = {}
): MotifSpec {
	return Object.freeze({
		id,
		name,
		description,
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
	pc('MAT-01', 'material_total', "Sum of C's pieces at P1 N3 B3 R5 Q9", 'numeric'),
	g('MAT-02', 'material_balance', 'White total − Black total', 'numeric'),
	pc('MAT-03', 'piece_count', "C's non-pawn pieces", 'count'),
	pc('MAT-04', 'pawn_count', "C's pawns", 'count'),
	pc('MAT-05', 'piece_inventory', '6 counts P,N,B,R,Q,K for C', 'count', { cardinality: 6 }),
	pc('MAT-06', 'bishop_pair', 'C has ≥2 bishops', 'binary', { heldOut: true }),
	pc('MAT-07', 'bishop_count', "C's bishops", 'count'),
	pc('MAT-08', 'bishop_square_colours', 'C bishops on light/dark squares', 'count', {
		cardinality: 2,
		tier: 'extended'
	}),
	g('MAT-09', 'opposite_bishops', 'One bishop each, different square colours', 'binary', {
		tier: 'extended'
	}),
	g('MAT-10', 'same_coloured_bishops', 'One bishop each, same square colour', 'binary', {
		tier: 'extended'
	}),
	pc('MAT-11', 'knight_count', "C's knights", 'count'),
	pc('MAT-12', 'rook_count', "C's rooks", 'count'),
	pc('MAT-13', 'queen_count', "C's queens", 'count'),
	pc('MAT-14', 'major_count', "C's rooks + queens", 'count'),
	pc('MAT-15', 'minor_count', "C's knights + bishops", 'count'),
	pc('MAT-16', 'exchange_imbalance', 'C has a rook for an enemy minor (+1/0/−1)', 'categorical', {
		cardinality: 3,
		tier: 'extended'
	}),
	pc('MAT-17', 'queen_present', 'C has a queen', 'binary'),
	pc('MAT-18', 'material_ratio', 'C total / (C + enemy total)', 'numeric', { tier: 'extended' }),
	pc('MAT-19', 'material_kingside', 'Value of C pieces on files e–h', 'numeric', {
		tier: 'extended'
	}),
	pc('MAT-20', 'material_queenside', 'Value of C pieces on files a–d', 'numeric', {
		tier: 'extended'
	}),
	pc('MAT-21', 'extra_queen', 'C has ≥2 queens', 'binary', { tier: 'extended' }),
	g('MAT-22', 'total_pieces', 'Non-king pieces on the board', 'count'),
	pc('KIN-01', 'king_attacked', "C's king is attacked by ≥1 enemy piece", 'binary'),
	pc('KIN-02', 'king_attacker_count', "Enemy pieces attacking C's king", 'count'),
	pc('KIN-03', 'king_attack_weight', "Sum of attacker values on C's king", 'numeric', {
		tier: 'extended'
	}),
	pc('KIN-04', 'king_attackers_by_type', "P,N,B,R,Q attackers on C's king", 'count', {
		cardinality: 5,
		tier: 'extended'
	}),
	pc('KIN-05', 'double_check', "≥2 enemy pieces attack C's king", 'binary', { tier: 'extended' }),
	pc(
		'KIN-06',
		'own_pieces_near_king',
		'C pieces (excl. king) within Chebyshev distance 2',
		'count'
	),
	pc('KIN-07', 'enemy_pieces_near_king', "Enemy pieces within distance 2 of C's king", 'count'),
	pc('KIN-08', 'king_ring_occupied', 'C pieces on the 8 adjacent squares', 'count'),
	pc('KIN-09', 'king_ring_attacked', 'Ring squares attacked by the enemy', 'count'),
	pc('KIN-10', 'king_ring_defended', 'Ring squares defended by C', 'count'),
	pc('KIN-11', 'king_ring_pawn_defended', 'Ring squares defended by C pawns', 'count', {
		tier: 'extended'
	}),
	pc('KIN-12', 'king_ring_holes', 'Ring squares neither occupied nor defended by C', 'count', {
		tier: 'extended'
	}),
	pc('KIN-13', 'king_shield_pawns', 'C pawns on the 3 squares directly ahead of the king', 'count'),
	pc('KIN-14', 'king_shield_gaps', 'Of those 3 squares, not occupied by a C pawn', 'count', {
		tier: 'extended'
	}),
	pc('KIN-15', 'king_castled', 'C king on g1/c1 (White) or g8/c8 (Black)', 'binary'),
	pc('KIN-16', 'king_on_home_square', 'C king on e1/d1 (White) or e8/d8 (Black)', 'binary'),
	pc('KIN-17', 'king_centralised', 'C king inside the 4×4 centre (c3–f6)', 'binary'),
	pc('KIN-18', 'king_on_edge', 'C king on file a/h or rank 1/8', 'binary'),
	pc('KIN-19', 'king_side_of_board', 'C king on kingside (e–h) vs queenside (a–d)', 'categorical', {
		cardinality: 2
	}),
	g(
		'KIN-20',
		'king_opposition',
		'Kings on the same file/rank with exactly one square between',
		'binary',
		{ tier: 'extended' }
	),
	g('KIN-21', 'king_distance', 'Chebyshev distance between kings', 'count'),
	pc('KIN-22', 'king_file_open', "No C pawn on the king's file", 'binary', { tier: 'extended' }),
	pc('KIN-23', 'king_file_semi_open', "No C pawn, ≥1 enemy pawn on the king's file", 'binary', {
		tier: 'extended'
	}),
	pc('KIN-24', 'king_file_pawn', 'C pawn directly in front of the king', 'binary', {
		tier: 'extended'
	}),
	pc('KIN-25', 'rook_on_king_file', "C rook on the king's file", 'binary', { tier: 'extended' }),
	pc('KIN-26', 'enemy_heavy_on_king_file', "Enemy rook/queen on the king's file", 'binary', {
		tier: 'extended'
	}),
	pc('KIN-27', 'king_escape_squares', 'Pseudo-legal king moves to unattacked squares', 'count'),
	pc('KIN-28', 'king_mobility', 'Pseudo-legal king moves', 'count', { tier: 'extended' }),
	pc('KIN-29', 'queen_near_king', "C queen within distance 2 of C's king", 'binary', {
		tier: 'extended'
	}),
	pc(
		'KIN-30',
		'back_rank_weak',
		'C king on back rank, no luft pawn, back rank open to an enemy heavy piece',
		'binary',
		{ tier: 'extended', heldOut: true }
	),
	pc('KIN-31', 'luft', "C has a pawn off its back rank on the king's wing", 'binary', {
		tier: 'extended'
	}),
	pc('KIN-32', 'smothered_king', 'All 8 king-adjacent squares occupied by C pieces', 'binary', {
		tier: 'extended'
	}),
	pc('PAW-01', 'isolated_pawn_count', 'C pawns with no C pawn on either adjacent file', 'count'),
	pc('PAW-02', 'has_isolated_pawn', 'PAW-01 > 0', 'binary'),
	pc('PAW-03', 'doubled_pawn_count', 'Σ over files max(0, C pawns on file − 1)', 'count'),
	pc('PAW-04', 'has_doubled_pawn', 'PAW-03 > 0', 'binary'),
	pc('PAW-05', 'tripled_pawn', 'Any file with ≥3 C pawns', 'binary', { tier: 'extended' }),
	pc(
		'PAW-06',
		'backward_pawn_count',
		'Pawns behind all C pawns on adjacent files, not pawn-defended, advance square attacked by an enemy pawn',
		'count',
		{ tier: 'extended', heldOut: true }
	),
	pc('PAW-07', 'passed_pawn_count', 'No enemy pawn on its file or adjacent files ahead', 'count', {
		heldOut: true
	}),
	pc('PAW-08', 'passed_pawn_rank', "Most advanced passed pawn's rel rank (0 if none)", 'ordinal', {
		cardinality: 8
	}),
	pc('PAW-09', 'passed_pawn_protected', 'Passed pawns defended by a C pawn', 'count', {
		tier: 'extended'
	}),
	pc('PAW-10', 'passed_pawn_blocked', 'Passed pawns with an enemy piece directly ahead', 'count', {
		tier: 'extended'
	}),
	pc(
		'PAW-11',
		'candidate_passed_count',
		'Not passed, but C support ≥ enemy blockers on the file/adjacent',
		'count',
		{ tier: 'extended' }
	),
	pc(
		'PAW-12',
		'connected_pawn_count',
		'Pawns with a C pawn on an adjacent file at same/adjacent rank',
		'count',
		{ tier: 'extended' }
	),
	pc('PAW-13', 'pawn_chain_count', 'Number of maximal diagonal C pawn chains', 'count', {
		tier: 'extended'
	}),
	pc('PAW-14', 'longest_pawn_chain', 'Pawns in the longest diagonal chain', 'count'),
	pc('PAW-15', 'pawns_in_chains', 'C pawns belonging to a chain of length ≥2', 'count', {
		tier: 'extended'
	}),
	pc(
		'PAW-16',
		'pawn_islands',
		'Number of maximal runs of adjacent files containing C pawns',
		'count'
	),
	pc('PAW-17', 'queenside_pawn_majority', 'C has more pawns on a–d than the enemy', 'binary', {
		tier: 'extended'
	}),
	pc('PAW-18', 'kingside_pawn_majority', 'C has more pawns on e–h than the enemy', 'binary', {
		tier: 'extended'
	}),
	pc('PAW-19', 'central_pawns', 'C pawns on d4/e4 (rel)', 'count'),
	pc('PAW-20', 'central_pawn_duo', 'Both central pawns present', 'binary', { tier: 'extended' }),
	pc('PAW-21', 'pawns_in_centre', 'C pawns on d4/e4/d5/e5', 'count'),
	pc('PAW-22', 'advanced_pawns', 'C pawns on rel rank ≥5', 'count'),
	pc('PAW-23', 'pawn_on_7th', 'C pawns on rel rank 7', 'count'),
	pc('PAW-24', 'pawn_on_6th', 'C pawns on rel rank 6', 'count', { tier: 'extended' }),
	pc('PAW-25', 'edge_pawns', 'C pawns on files a/h', 'count', { tier: 'extended' }),
	pc('PAW-26', 'pawn_tension', 'C pawns attacking and attacked by enemy pawns', 'count', {
		tier: 'extended'
	}),
	pc(
		'PAW-27',
		'hanging_pawn_duo',
		'Two adjacent C pawns on rel rank 4, no adjacent C pawns, not pawn-defended',
		'binary',
		{ tier: 'extended' }
	),
	pc('PAW-28', 'pawn_weakness_count', 'isolated + doubled + backward', 'count'),
	pc(
		'PAW-29',
		'hole_count',
		'Rel ranks 2–6 squares no C pawn can ever defend, not occupied by C',
		'count',
		{ tier: 'extended' }
	),
	pc('PAW-30', 'outpost_pawn', 'C pawn on an outpost square', 'binary', { tier: 'extended' }),
	pc('PAW-31', 'pawn_break', 'C has a pawn advance that trades pawns / opens a file', 'binary', {
		tier: 'extended'
	}),
	pc('PAW-32', 'pawn_storm', "C pawns on rel ranks 4–6 on the enemy king's wing", 'count', {
		tier: 'extended'
	}),
	pc('PAW-33', 'pawn_colour_majority', 'C pawns on light/dark squares', 'count', {
		cardinality: 2,
		tier: 'extended'
	}),
	pc('PAW-34', 'doubled_isolated_pawn', 'C pawns both doubled and isolated', 'count', {
		tier: 'extended'
	}),
	pc('PAW-35', 'pawn_blocking_bishop', 'C pawns on a diagonal of a C bishop', 'count', {
		tier: 'extended'
	}),
	pc('ACT-01', 'undeveloped_minors', 'C knights/bishops on their home squares', 'count'),
	pc('ACT-02', 'undeveloped_knights', 'C knights on b1/g1 (White) or b8/g8 (Black)', 'count'),
	pc('ACT-03', 'undeveloped_bishops', 'C bishops on c1/f1 (White) or c8/f8 (Black)', 'count'),
	pc('ACT-04', 'developed_minors', 'C minors off their home squares', 'count'),
	pc('ACT-05', 'knight_on_edge', 'C knight on file a/h', 'binary'),
	pc('ACT-06', 'knight_on_rim', 'C knight on file a/h or rank 1/8', 'binary'),
	pc('ACT-07', 'knight_own_third_rank', 'C knight on its own 3rd rank (rel rank 3)', 'binary'),
	pc('ACT-08', 'knight_centralised', 'C knight inside the 4×4 centre', 'binary'),
	pc(
		'ACT-09',
		'knight_outpost',
		'C knight on a square defended by a C pawn and not attackable by an enemy pawn',
		'binary'
	),
	pc('ACT-10', 'knight_outpost_enemy_half', 'ACT-09 on rel ranks 5–6', 'binary', {
		tier: 'extended'
	}),
	pc(
		'ACT-11',
		'knight_attacks_two_plus',
		'C knights attacking ≥2 enemy pieces (any value)',
		'count'
	),
	pc(
		'ACT-12',
		'knight_attacks_two_valuable',
		'C knights attacking ≥2 enemy pieces worth ≥3',
		'count',
		{ tier: 'extended' }
	),
	pc(
		'ACT-13',
		'knight_attacked_value',
		'Total value of enemy pieces attacked by C knights',
		'numeric',
		{ tier: 'extended' }
	),
	pc(
		'ACT-14',
		'knight_fork',
		'A C knight attacks ≥2 enemy pieces worth ≥3, or king + one other',
		'binary',
		{ tier: 'extended' }
	),
	pc('ACT-15', 'piece_mobility', 'Pseudo-legal moves per C piece type', 'count', {
		cardinality: 6
	}),
	pc('ACT-16', 'total_mobility', 'Sum of pseudo-legal moves of C pieces', 'count'),
	pc('ACT-17', 'rook_open_file', 'C rooks on open files', 'count'),
	pc('ACT-18', 'rook_semi_open_file', 'C rooks on semi-open files', 'count'),
	pc('ACT-19', 'rook_controls_open_file', 'C rooks attacking along an open file', 'count', {
		tier: 'extended'
	}),
	pc('ACT-20', 'rook_on_7th', 'C rooks on rel rank 7', 'count'),
	pc('ACT-21', 'rooks_doubled', '≥2 C rooks on one file', 'count', { tier: 'extended' }),
	pc('ACT-22', 'rooks_connected', 'C rooks on the same rank with no pieces between', 'binary', {
		tier: 'extended'
	}),
	pc(
		'ACT-23',
		'rook_behind_passed_pawn',
		'C rook on the file of a C passed pawn, behind it',
		'binary',
		{ tier: 'extended' }
	),
	pc('ACT-24', 'rook_opposite_king', "C rook on the enemy king's file/rank", 'binary', {
		tier: 'extended'
	}),
	pc(
		'ACT-25',
		'bishop_long_diagonal',
		'C bishop on a1–h8 / h1–a8 with a clear path enemy-ward',
		'binary',
		{ tier: 'extended', heldOut: true }
	),
	pc('ACT-26', 'bishop_fianchetto', 'C bishop on b2/g2 (rel)', 'binary', { tier: 'extended' }),
	pc(
		'ACT-27',
		'bishop_outside_pawn_chain',
		'C bishop not blocked by C pawns on its diagonals',
		'binary',
		{ tier: 'extended' }
	),
	pc(
		'ACT-28',
		'bishop_good',
		"C bishop's own pawns mostly on the opposite square colour",
		'binary',
		{ tier: 'extended' }
	),
	pc('ACT-29', 'bishop_bad', "C bishop's own pawns mostly on its own colour", 'binary', {
		tier: 'extended'
	}),
	pc('ACT-30', 'piece_on_home_square', 'C non-king pieces on their home squares', 'count', {
		tier: 'extended'
	}),
	pc('ACT-31', 'queen_developed', 'C queen off its home square', 'binary', { tier: 'extended' }),
	pc('ACT-32', 'piece_trapped', 'C pieces with ≤1 pseudo-legal move', 'count', {
		tier: 'extended'
	}),
	pc('ACT-33', 'pieces_in_enemy_half', 'C pieces on rel ranks 5–8', 'count'),
	pc('ACT-34', 'pieces_undefended', 'C pieces attacked and not defended', 'count', {
		tier: 'extended'
	}),
	pc('ACT-35', 'defended_pieces', 'C pieces defended by another C piece', 'count', {
		tier: 'extended'
	}),
	pc('ACT-36', 'battery', 'Two C sliders aligned on a line', 'count', { tier: 'extended' }),
	pc(
		'ACT-37',
		'avg_distance_to_enemy_king',
		'Mean Chebyshev distance from C pieces to the enemy king',
		'numeric',
		{ tier: 'extended' }
	),
	g('LIN-01', 'open_files', 'Files with no pawns', 'count'),
	pc('LIN-02', 'half_open_files', 'Files with no C pawns but ≥1 enemy pawn', 'count'),
	g('LIN-03', 'closed_files', 'Files with ≥1 pawn of each colour', 'count', { tier: 'extended' }),
	pc('LIN-04', 'open_file_control', 'Open files attacked by C rooks/queens', 'count', {
		tier: 'extended'
	}),
	pc('LIN-05', 'heavy_on_open_file', 'C rooks/queens on open files', 'count', { tier: 'extended' }),
	g('LIN-06', 'open_diagonals', 'Long diagonals with no pawns', 'count', { tier: 'extended' }),
	pc('LIN-07', 'bishop_diagonal_open', 'C bishops on pawn-free diagonals', 'count', {
		tier: 'extended'
	}),
	pc('LIN-08', 'colour_complex_control', 'Light/dark squares attacked by C', 'count', {
		cardinality: 2,
		tier: 'extended'
	}),
	pc(
		'LIN-09',
		'weak_colour_complex',
		'C pawns concentrated on one colour, opposite colour weakly defended',
		'binary',
		{ tier: 'extended' }
	),
	pc('LIN-10', 'outpost_squares', 'Potential outpost squares for C', 'count', { tier: 'extended' }),
	pc('LIN-11', 'max_attackers_on_square', 'Max over 64 squares of C pieces attacking it', 'count'),
	pc('LIN-12', 'max_defenders_on_square', 'Max over 64 squares of C pieces defending it', 'count', {
		tier: 'extended'
	}),
	pc('LIN-13', 'max_net_attackers', 'Max(attackers − defenders) per square', 'numeric', {
		tier: 'extended'
	}),
	pc('LIN-14', 'squares_with_2plus_attackers', 'Squares attacked by ≥2 C pieces', 'count'),
	pc('LIN-15', 'squares_with_3plus_attackers', 'Squares attacked by ≥3 C pieces', 'count', {
		tier: 'extended'
	}),
	g('LIN-16', 'contested_squares', 'Squares attacked by both colours', 'count', {
		tier: 'extended'
	}),
	pc('LIN-17', 'controlled_squares', 'Squares attacked by C', 'count'),
	pc('LIN-18', 'pins', 'C pieces pinned to a more valuable piece', 'count'),
	pc('LIN-19', 'pins_to_king', 'C pieces absolutely pinned', 'count'),
	pc('LIN-20', 'pins_to_queen', 'C pieces relatively pinned', 'count', { tier: 'extended' }),
	pc('LIN-21', 'skewers', 'C sliders skewering ≥2 enemy pieces', 'count', { tier: 'extended' }),
	pc('LIN-22', 'xray_attacks', 'C sliders attacking through one enemy piece to another', 'count', {
		tier: 'extended',
		heldOut: true
	}),
	pc(
		'LIN-23',
		'line_to_enemy_king',
		'C sliders with a clear/one-blocker line to the enemy king',
		'count',
		{ tier: 'extended' }
	),
	pc(
		'LIN-24',
		'discovered_check_potential',
		'Moving a C piece would give a discovered check',
		'binary',
		{ tier: 'extended' }
	),
	pc('LIN-25', 'back_rank_control', 'C rook/queen attacks the enemy back rank', 'binary', {
		tier: 'extended'
	}),
	pc('LIN-26', 'seventh_rank_control', 'C rook/queen on/attacking rel rank 7', 'binary', {
		tier: 'extended'
	}),
	g('TAC-01', 'legal_moves', 'Legal moves for the side to move', 'count'),
	g('TAC-02', 'captures', 'Legal captures for the side to move', 'count'),
	g('TAC-03', 'checks', 'Legal checking moves', 'count'),
	g('TAC-04', 'mate_in_1', 'A legal move gives checkmate', 'binary'),
	g('TAC-05', 'best_capture_value', 'Max value of a legal capture', 'count'),
	pc(
		'TAC-06',
		'en_prise_pieces',
		'C pieces attacked and (undefended or attacked by lower value)',
		'count'
	),
	pc('TAC-07', 'hanging_pieces', 'C pieces attacked and undefended', 'count'),
	pc('TAC-08', 'attacked_pieces', 'C pieces attacked by the enemy', 'count'),
	pc('TAC-09', 'attacked_queen', 'C queen attacked', 'binary', { tier: 'extended' }),
	pc('TAC-10', 'attacked_rook', 'C rook attacked', 'binary', { tier: 'extended' }),
	pc('TAC-11', 'attacked_minor', 'C knight/bishop attacked', 'binary', { tier: 'extended' }),
	pc('TAC-12', 'attacked_pawns', 'C pawns attacked', 'count', { tier: 'extended' }),
	pc('TAC-13', 'defended_under_attack', 'C pieces attacked and defended', 'count', {
		tier: 'extended'
	}),
	pc('TAC-14', 'forks', 'C pieces attacking ≥2 enemy pieces worth ≥3, or king+piece', 'count', {
		tier: 'extended'
	}),
	pc(
		'TAC-15',
		'double_attacks',
		'≥2 C pieces attacking the same enemy piece, or one C piece attacking ≥2',
		'count',
		{ tier: 'extended' }
	),
	pc('TAC-16', 'discovered_attacks', 'Moving a C piece reveals an attack by a C slider', 'count', {
		tier: 'extended'
	}),
	pc('TAC-17', 'overloaded_defenders', 'C pieces defending ≥2 attacked C pieces', 'count', {
		tier: 'extended',
		heldOut: true
	}),
	pc('TAC-18', 'threats', 'Enemy pieces attacked and undefended (or by lower value)', 'count'),
	pc('TAC-19', 'threat_balance', 'C threats − enemy threats', 'numeric', { tier: 'extended' }),
	g('TAC-21', 'exchange_available', 'A legal capture by an equal-or-lower-value piece', 'binary', {
		tier: 'extended'
	}),
	g('TAC-22', 'promotion_available', 'A legal move promotes', 'binary', { tier: 'extended' }),
	g('TAC-23', 'check_evasions', 'Legal replies when in check', 'count', { tier: 'extended' }),
	g('TAC-24', 'zugzwang_suspect', '≤3 legal moves, not in check, no captures', 'binary', {
		tier: 'extended'
	}),
	pc('SPA-01', 'centre_control', 'd4/e4/d5/e5 squares attacked by C', 'count'),
	pc('SPA-02', 'centre_occupancy', 'C pieces on the 4 central squares', 'count', { heldOut: true }),
	pc('SPA-03', 'centre_pawn_count', 'C pawns on the 4 central squares', 'count'),
	pc('SPA-04', 'space', 'Enemy-half squares attacked by C, excluding C-occupied', 'count'),
	g('SPA-05', 'space_advantage', 'C space − enemy space', 'numeric', { tier: 'extended' }),
	pc('SPA-06', 'pieces_in_enemy_half', 'C pieces on rel ranks 5–8', 'count'),
	pc('SPA-07', 'penetration', 'C pieces on rel ranks 6–8', 'count', { tier: 'extended' }),
	pc('SPA-08', 'kingside_pieces', 'C pieces on files e–h', 'count', { tier: 'extended' }),
	pc('SPA-09', 'queenside_pieces', 'C pieces on files a–d', 'count', { tier: 'extended' }),
	pc('SPA-10', 'kingside_attackers', 'C pieces attacking squares around the enemy king', 'count', {
		tier: 'extended'
	}),
	pc(
		'SPA-11',
		'distance_king_to_centre',
		'Chebyshev distance from C king to the nearest central square',
		'count',
		{ tier: 'extended' }
	),
	pc('SPA-12', 'distance_queen_to_enemy_king', 'Chebyshev distance C queen → enemy king', 'count', {
		tier: 'extended'
	}),
	pc('SPA-13', 'compactness', 'Mean pairwise distance among C pieces', 'numeric', {
		tier: 'extended'
	}),
	pc('SPA-14', 'rank_distribution', 'C piece counts per rank', 'count', {
		cardinality: 8,
		tier: 'extended'
	}),
	g('STA-01', 'turn', 'Side to move', 'categorical', { cardinality: 2 }),
	g('STA-02', 'castling_rights', 'KQkq bitmask', 'categorical', { cardinality: 16 }),
	g('STA-03', 'en_passant', 'En-passant target square', 'categorical', { cardinality: 17 }),
	g('STA-04', 'phase', 'Opening / middlegame / endgame by piece count', 'categorical', {
		cardinality: 3
	}),
	g('STA-05', 'in_check', 'Side to move is in check', 'binary', { heldOut: true }),
	g('STA-06', 'checkmate', 'Side to move is checkmated', 'binary', { tier: 'extended' }),
	g('STA-07', 'stalemate', 'Side to move is stalemated', 'binary', { tier: 'extended' }),
	g('STA-08', 'insufficient_material', 'No legal mating material', 'binary', { tier: 'extended' }),
	g('STA-09', 'game_over', 'Any terminal state', 'binary', { tier: 'extended' }),
	g('END-01', 'endgame_type', 'e.g. KQK, KRK, KPK, rook endgame, opposite bishops', 'categorical', {
		cardinality: 10,
		tier: 'extended'
	}),
	g('END-02', 'pawnless', 'No pawns', 'binary', { tier: 'extended' }),
	g('END-03', 'only_kings', 'Only the two kings', 'binary', { tier: 'extended' }),
	g('END-04', 'minor_endgame', 'Only minors + pawns', 'binary', { tier: 'extended' }),
	g('END-05', 'rook_endgame', 'Rooks present, no queens', 'binary', {
		tier: 'extended',
		heldOut: true
	}),
	g('END-06', 'queen_endgame', 'Queens present, reduced material', 'binary', { tier: 'extended' }),
	g(
		'END-07',
		'opposite_bishops_endgame',
		'One bishop each on different colours, no other pieces',
		'binary',
		{ tier: 'extended' }
	),
	g('END-08', 'passed_pawn_race', 'Both sides have a passed pawn', 'binary', { tier: 'extended' }),
	pc('END-09', 'king_activity', 'C king mobility + centrality', 'count', { tier: 'extended' }),
	g('END-10', 'pawn_race_tempo', "Side to move's passed pawn is closer to promotion", 'binary', {
		tier: 'extended'
	})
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
			description: string;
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
				description: motif.description,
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
