import { Chess } from 'chess.js';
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

async function waitFor(check: () => boolean, timeoutMs: number, message: string): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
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

	analyse(fen: string, options: ToolEngineOptions): Promise<EngineContext> {
		const key = `${options.engine}|${options.network}`;
		const previous = this.queues.get(key) ?? Promise.resolve();
		const next = previous.catch(() => undefined).then(() => this.run(key, fen, options));
		this.queues.set(key, next);
		return next;
	}

	private async run(key: string, fen: string, options: ToolEngineOptions): Promise<EngineContext> {
		const client = this.client(key, options);
		if (client.status === 'idle') client.start();

		await waitFor(
			() => client.status === 'ready' || client.status === 'error',
			20_000,
			'The engine did not become ready in time.'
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
				client.status === 'error' ||
				(client.fen === fen && client.lines.length > 0 && client.search !== 'searching'),
			30_000,
			'The engine did not return an analysis in time.'
		);
		if (engineErrored(client)) {
			throw new Error(client.error || 'The engine failed while analysing the position.');
		}
		if (client.fen !== fen || client.lines.length === 0) {
			throw new Error('The engine did not return an analysis for that position.');
		}

		return snapshotFrom(client);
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
		for (const client of this.clients.values()) client.dispose();
		this.clients.clear();
	}
}

export interface ChessToolExecutorOptions {
	getClient: () => EngineClient | null;
	getSettings: () => LlmSettings;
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

	constructor(options: ChessToolExecutorOptions) {
		this.getClient = options.getClient;
		this.getSettings = options.getSettings;
	}

	motifSummary(fen: string): string {
		assertFen(fen);
		return `Motif summary for ${fen}\n\n${formatMotifSummary(extractMotifRecord(fen))}`;
	}

	engineSummary(snapshot: EngineContext, fen: string): string {
		const turn: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
		return `Analysis for ${fen}\n\n${formatEngineSummary(snapshot, turn)}`;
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

		if (current && wantsDefaults && current.fen === args.fen && current.lines.length > 0) {
			return this.engineSummary(snapshotFrom(current), args.fen);
		}

		const engine = args.engine ?? current?.engine.id ?? 'lite';
		const network =
			args.network && isLc0NetworkId(args.network)
				? args.network
				: (current?.network ?? DEFAULT_LC0_NETWORK);
		const snapshot = await this.pool.analyse(args.fen, {
			engine,
			network,
			depth: args.depth ?? settings.engine.depth,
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
		const options: BoardHtmlOptions = {
			orientation: args.orientation,
			highlights: args.highlights,
			size: args.size
		};
		return { html: boardHtml(args.fen, options), fen: args.fen };
	}

	dispose(): void {
		this.pool.dispose();
	}
}
