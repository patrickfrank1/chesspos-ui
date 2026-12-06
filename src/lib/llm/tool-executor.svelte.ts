import { Chess } from 'chess.js';
import { SvelteSet } from 'svelte/reactivity';
import { EngineClient } from '#lib/engine/client.svelte.js';
import { findEngine, type EngineId } from '#lib/engine/engines.js';
import { DEFAULT_LC0_NETWORK, isLc0NetworkId, type Lc0NetworkId } from '#lib/engine/lc0.js';
import { extractMotifRecord } from '#lib/motifs/index.js';
import { boardHtml, type BoardHtmlOptions } from './board-html.js';
import { analysePositionSchema, getMotifsSchema, renderBoardSchema } from './chess-tools.js';
import { formatEngineSummary, formatMotifSummary, type EngineContext } from './context.js';
import type { LlmSettings } from './settings.js';

interface ToolEngineOptions {
	engine: EngineId;
	network: Lc0NetworkId;
	depth: number;
	multipv: number;
	hash: number;
	threads: number;
}

function assertFen(fen: string): void {
	try {
		new Chess(fen);
	} catch {
		throw new Error(`Invalid FEN: ${fen}`);
	}
}

function snapshotFrom(client: EngineClient): EngineContext {
	return {
		name: client.name || client.engine.name,
		status:
			client.search === 'searching' ? 'searching' : client.search === 'paused' ? 'paused' : 'idle',
		lines: [...client.lines],
		raw: [...client.raw]
	};
}

async function waitFor(
	check: () => boolean,
	timeoutMs: number,
	message: string,
	shouldStop?: () => boolean
): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (shouldStop?.()) throw new Error('The tool analysis was stopped.');
		if (check()) return;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error(message);
}

function engineErrored(client: EngineClient): boolean {
	return client.status === 'error';
}

/** Lazily owns one engine worker per engine/network combination. */
class ToolEnginePool {
	private readonly clients = new Map<string, EngineClient>();
	private readonly queues = new Map<string, Promise<unknown>>();
	private generation = 0;

	analyse(fen: string, options: ToolEngineOptions): Promise<EngineContext> {
		const key = `${options.engine}|${options.network}`;
		const previous = this.queues.get(key) ?? Promise.resolve();
		const next = previous.catch(() => undefined).then(() => this.run(key, fen, options));
		this.queues.set(key, next);
		return next;
	}

	stopAll(): void {
		this.generation += 1;
		for (const client of this.clients.values()) client.dispose();
		this.clients.clear();
	}

	private async run(key: string, fen: string, options: ToolEngineOptions): Promise<EngineContext> {
		const generation = this.generation;
		const stopped = () => generation !== this.generation;
		const client = this.client(key, options);

		try {
			if (client.status === 'idle') client.start();

			await waitFor(
				() => client.status === 'ready' || client.status === 'error',
				20_000,
				'The engine did not become ready in time.',
				stopped
			);
			if (client.status !== 'ready') {
				throw new Error(client.error || 'The engine could not be started.');
			}

			client.analyse(fen, {
				depth: options.depth,
				multipv: options.multipv,
				hash: options.hash,
				threads: options.threads
			});

			await waitFor(
				() =>
					engineErrored(client) ||
					(client.fen === fen && client.lines.length > 0 && client.search !== 'searching'),
				30_000,
				'The engine did not return an analysis in time.',
				stopped
			);
			if (engineErrored(client)) {
				throw new Error(client.error || 'The engine failed while analysing the position.');
			}
			if (client.fen !== fen || client.lines.length === 0) {
				throw new Error('The engine did not return an analysis for that position.');
			}

			return snapshotFrom(client);
		} catch (error) {
			// Never leave a timed-out or stopped search burning CPU in the tab.
			if (client.search === 'searching') client.pause();
			throw error;
		}
	}

	private client(key: string, options: ToolEngineOptions): EngineClient {
		const existing = this.clients.get(key);
		if (existing) return existing;

		const client = new EngineClient(
			findEngine(options.engine),
			typeof crossOriginIsolated !== 'undefined' ? crossOriginIsolated : false,
			undefined,
			options.network
		);
		this.clients.set(key, client);
		return client;
	}

	dispose(): void {
		this.stopAll();
	}
}

export interface ChessToolExecutorOptions {
	getClient: () => EngineClient | null;
	getSettings: () => LlmSettings;
	getKnownFens?: () => string[];
}

/**
 * Executes the client-side tools that the LLM can call. The same formatting
 * functions are used by the initial context, so a tool result and the
 * pre-filled context are consistent.
 */
export class ChessToolExecutor {
	private readonly pool = new ToolEnginePool();
	private readonly getClient: () => EngineClient | null;
	private readonly getSettings: () => LlmSettings;
	private getKnownFens: () => string[];
	private readonly knownFens = new SvelteSet<string>();
	private sharedGeneration = 0;

	constructor(options: ChessToolExecutorOptions) {
		this.getClient = options.getClient;
		this.getSettings = options.getSettings;
		this.getKnownFens = options.getKnownFens ?? (() => []);
	}

	setKnownFensProvider(provider: () => string[]): void {
		this.getKnownFens = provider;
	}

	private rememberFen(fen: string): void {
		this.knownFens.add(fen);
	}

	private refreshKnownFens(): void {
		for (const fen of this.getKnownFens()) this.knownFens.add(fen);
	}

	motifSummary(fen: string): string {
		assertFen(fen);
		this.rememberFen(fen);
		return `Motif summary for ${fen}\n\n${formatMotifSummary(extractMotifRecord(fen))}`;
	}

	engineSummary(snapshot: EngineContext, fen: string): string {
		const turn: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
		return `Analysis for ${fen}\n\n${formatEngineSummary(snapshot, turn, { rawLimit: 12 })}`;
	}

	async execute(toolName: string, input: unknown): Promise<unknown> {
		switch (toolName) {
			case 'get_motifs': {
				const { fen } = getMotifsSchema.parse(input);
				return this.motifSummary(fen);
			}
			case 'analyse_position': {
				const args = analysePositionSchema.parse(input);
				return this.analyse(args);
			}
			case 'render_board': {
				const args = renderBoardSchema.parse(input);
				return this.renderBoard(args);
			}
			default:
				throw new Error(`Unknown tool: ${toolName}`);
		}
	}

	private async analyse(args: ReturnType<typeof analysePositionSchema.parse>): Promise<string> {
		assertFen(args.fen);
		this.rememberFen(args.fen);
		if (args.network && !isLc0NetworkId(args.network)) {
			throw new Error(`Unknown Leela network: ${args.network}`);
		}
		const current = this.getClient();
		const settings = this.getSettings();
		const wantsDefaults =
			args.engine === undefined &&
			args.network === undefined &&
			args.depth === undefined &&
			args.multipv === undefined &&
			args.hash === undefined &&
			args.threads === undefined;

		// When the settings are omitted, reuse the analysis that the panel
		// already kicked off. If it is still running, wait for the async result
		// instead of starting a second engine worker.
		if (current && wantsDefaults && current.fen === args.fen) {
			if (current.search !== 'searching' && current.lines.length === 0) {
				current.analyse(args.fen, {
					depth: settings.engine.depth,
					multipv: settings.engine.multipv,
					hash: settings.engine.hash,
					threads: settings.engine.threads
				});
			}

			const generation = this.sharedGeneration;
			await waitFor(
				() => current.search !== 'searching' && current.lines.length > 0,
				20_000,
				'The running analysis did not finish in time.',
				() => generation !== this.sharedGeneration
			);
			if (current.fen === args.fen && current.lines.length > 0) {
				return this.engineSummary(snapshotFrom(current), args.fen);
			}
		}

		const engine = args.engine ?? 'lite';
		const network =
			args.network && isLc0NetworkId(args.network)
				? args.network
				: (current?.network ?? DEFAULT_LC0_NETWORK);
		const snapshot = await this.pool.analyse(args.fen, {
			engine,
			network,
			depth: Math.min(args.depth ?? settings.engine.depth, 24),
			multipv: args.multipv ?? settings.engine.multipv,
			hash: args.hash ?? settings.engine.hash,
			threads: args.threads ?? settings.engine.threads
		});

		return this.engineSummary(snapshot, args.fen);
	}

	private renderBoard(args: ReturnType<typeof renderBoardSchema.parse>): {
		html: string;
		fen: string;
	} {
		assertFen(args.fen);
		this.refreshKnownFens();
		if (!this.knownFens.has(args.fen)) {
			throw new Error(
				'render_board only accepts a FEN from the current context or a previous tool result. Call get_motifs or analyse_position for a new position first.'
			);
		}

		const options: BoardHtmlOptions = {
			orientation: args.orientation,
			highlights: args.highlights,
			size: args.size
		};
		return { html: boardHtml(args.fen, options), fen: args.fen };
	}

	stop(): void {
		this.sharedGeneration += 1;
		this.pool.stopAll();
	}

	dispose(): void {
		this.pool.dispose();
	}
}
