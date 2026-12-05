/**
 * Leela Chess Zero networks. The WebAssembly build has the smallest
 * recommended network embedded; the others are served from our own files so
 * the browser is allowed to download them. Every network comes with an ONNX
 * model, which the engine evaluates with ONNX Runtime Web.
 */
export type Lc0NetworkId =
	| 'embedded'
	| 'large'
	| 'maia-1100'
	| 'maia-1200'
	| 'maia-1300'
	| 'maia-1400'
	| 'maia-1500'
	| 'maia-1600'
	| 'maia-1700'
	| 'maia-1800'
	| 'maia-1900'
	| 'maia-2200';

export interface Lc0Network {
	id: Lc0NetworkId;
	name: string;
	description: string;
	/** What this network downloads on top of the shared engine. */
	size: string;
	rating?: number;
	/** A network file which replaces the embedded one. */
	network?: string;
	model: string;
}

export const DEFAULT_LC0_NETWORK: Lc0NetworkId = 'embedded';

function maia(rating: number): Lc0Network {
	const id = `maia-${rating}` as Lc0NetworkId;

	return {
		id,
		name: `Maia ${rating}`,
		description: `Plays like a human rated about ${rating}. Useful for reviewing games at that level.`,
		size: '4.7 MB',
		rating,
		network: `/lc0/networks/${id}.pb.gz`,
		model: `/lc0/models/${id}.onnx`
	};
}

export const LC0_NETWORKS: Lc0Network[] = [
	{
		id: 'embedded',
		name: 'Small net (t1-256x10)',
		description:
			"Leela's default network. A good balance of strength and download size for casual analysis.",
		size: '78 MB',
		model: '/lc0/models/default.onnx'
	},
	{
		id: 'large',
		name: 'Large net (t1-512x15x8h)',
		description:
			'The strongest classical network here. Best positional play, but a large download and slower search.',
		size: '473 MB',
		network: '/lc0/networks/large.pb.gz',
		model: '/lc0/models/large.onnx'
	},
	maia(1100),
	maia(1200),
	maia(1300),
	maia(1400),
	maia(1500),
	maia(1600),
	maia(1700),
	maia(1800),
	maia(1900),
	maia(2200)
];

export interface Lc0NetworkGroup {
	label: string;
	networks: Lc0Network[];
}

export const LC0_NETWORK_GROUPS: Lc0NetworkGroup[] = [
	{
		label: 'Classical networks',
		networks: LC0_NETWORKS.filter((network) => network.rating === undefined)
	},
	{
		label: 'Human-like networks',
		networks: LC0_NETWORKS.filter((network) => network.rating !== undefined)
	}
];

export function findLc0Network(id: Lc0NetworkId): Lc0Network {
	const network = LC0_NETWORKS.find((candidate) => candidate.id === id);
	if (!network) throw new Error(`Unknown Leela network: ${id}`);
	return network;
}

export function isLc0NetworkId(value: unknown): value is Lc0NetworkId {
	return LC0_NETWORKS.some((network) => network.id === value);
}
