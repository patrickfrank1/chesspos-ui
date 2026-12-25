import type { EngineClient, SearchSettings } from './client.svelte.js';
import { EngineClient as Client } from './client.svelte.js';
import { findEngine, type Engine, type EngineId } from './engines.js';
import { DEFAULT_LC0_NETWORK, type Lc0NetworkId } from './lc0.js';
import type { SpawnWorker } from './worker.js';
import { analysisCacheKey, type AnalysisRequest } from '../llm/analysis-cache.js';
import type { EngineContext } from '../llm/context.js';
import { engineSnapshotFromClient } from '../state/board-analysis.js';

export interface EngineServiceOptions {
	engine: EngineId;
	network?: Lc0NetworkId;
	isolated?: boolean;
	spawn?: SpawnWorker;
	clientFactory?: (
		engine: Engine,
		isolated: boolean,
		spawn: SpawnWorker | undefined,
		network: Lc0NetworkId
	) => EngineClient;
}

function toSearchSettings(request: AnalysisRequest): SearchSettings {
	return {
		depth: request.depth === Infinity ? 'infinite' : request.depth,
		multipv: request.multipv,
		hash: request.hash,
		threads: request.threads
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
		if (shouldStop?.()) throw new Error('The analysis was stopped.');
		if (check()) return;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error(message);
}

function engineErrored(client: EngineClient): boolean {
	return client.status === 'error';
}

interface LiveRequest {
	fen: string;
	request: AnalysisRequest;
	key: string;
}

/**
 * Owns the one workspace engine worker configured by the Analysis settings and
 * schedules live and finite searches on it. The coach can only request the
 * configured engine/network; a finite coach job temporarily preempts a live
 * analysis and the live analysis is restored afterwards.
 */
export class EngineService {
	client = $state.raw<EngineClient | null>(null);

	private readonly isolated: boolean;
	private readonly spawn?: SpawnWorker;
	private readonly clientFactory?: EngineServiceOptions['clientFactory'];
	private engineId: EngineId;
	private network: Lc0NetworkId;
	private generation = 0;
	private liveRequest: LiveRequest | null = null;
	private currentRequest: LiveRequest | null = null;
	private jobs: Promise<unknown> = Promise.resolve();
	private jobRunning = false;

	constructor(options: EngineServiceOptions) {
		this.isolated = options.isolated ?? false;
		this.spawn = options.spawn;
		this.clientFactory = options.clientFactory;
		this.engineId = options.engine;
		this.network = options.network ?? DEFAULT_LC0_NETWORK;
		this.configure(this.engineId, this.network);
	}

	configure(engineId: EngineId, network: Lc0NetworkId): void {
		if (this.client && this.engineId === engineId && this.network === network) return;

		this.generation += 1;
		this.liveRequest = null;
		this.currentRequest = null;
		this.jobRunning = false;
		const previous = this.client;
		this.client = null;
		previous?.dispose();

		this.engineId = engineId;
		this.network = network;
		const client = this.createClient(engineId, network);
		this.client = client;
		client.start();
	}

	getClient(): EngineClient | null {
		return this.client;
	}

	getActiveRequest(): { fen: string; request: AnalysisRequest } | null {
		const current = this.currentRequest;
		return current ? { fen: current.fen, request: current.request } : null;
	}

	startLive(fen: string, request: AnalysisRequest): void {
		this.assertConfiguredRequest(request);
		const key = analysisCacheKey(fen, request);
		this.liveRequest = { fen, request, key };
		const client = this.client;
		if (!client || client.status !== 'ready' || this.jobRunning) return;

		const same = this.currentRequest?.key === key && client.fen === fen;
		if (same && (client.search === 'searching' || client.lines.length > 0)) return;

		this.currentRequest = { fen, request, key };
		client.analyse(fen, toSearchSettings(request));
	}

	stopLive(): void {
		this.liveRequest = null;
		if (!this.jobRunning && this.client?.search === 'searching') this.client.pause();
	}

	pause(): void {
		this.client?.pause();
	}

	resume(): void {
		if (this.client?.search === 'paused') this.client.resume();
	}

	/**
	 * Runs a finite analysis on the configured worker, reusing/awaiting the
	 * current live search when it is for the same position and request.
	 */
	analyse(fen: string, request: AnalysisRequest): Promise<EngineContext> {
		this.assertConfiguredRequest(request);
		const generation = this.generation;
		const next = this.jobs
			.catch(() => undefined)
			.then(() => this.runRequest(fen, request, generation));
		this.jobs = next.catch(() => undefined);
		return next;
	}

	dispose(): void {
		this.generation += 1;
		this.liveRequest = null;
		this.currentRequest = null;
		this.jobRunning = false;
		const client = this.client;
		this.client = null;
		client?.dispose();
	}

	private createClient(engineId: EngineId, network: Lc0NetworkId): EngineClient {
		const engine = findEngine(engineId);
		if (this.clientFactory) {
			return this.clientFactory(engine, this.isolated, this.spawn, network);
		}
		return new Client(engine, this.isolated, this.spawn, network);
	}

	private assertConfiguredRequest(request: AnalysisRequest): void {
		if (request.engine !== this.engineId || request.network !== this.network) {
			throw new Error(
				`The coach can only use the configured analysis engine (${this.engineId}/${this.network}).`
			);
		}
	}

	private async runRequest(
		fen: string,
		request: AnalysisRequest,
		generation: number
	): Promise<EngineContext> {
		const stopped = () => generation !== this.generation;
		if (stopped() || !this.client) throw new Error('The engine changed while analysing.');

		const client = this.client;
		let startedJob = false;
		try {
			if (client.status === 'idle') client.start();
			await waitFor(
				() => client.status === 'ready' || client.status === 'error',
				20_000,
				'The engine did not become ready in time.',
				stopped
			);
			if (stopped()) throw new Error('The analysis was stopped.');
			if (client.status !== 'ready') {
				throw new Error(client.error || 'The engine could not be started.');
			}

			const key = analysisCacheKey(fen, request);
			const current = this.currentRequest;
			if (current?.key === key && client.fen === fen) {
				if (client.search === 'searching') {
					await waitFor(
						() => client.search !== 'searching' || client.fen !== fen || client.status === 'error',
						30_000,
						'The running analysis did not finish in time.',
						stopped
					);
				}
				if (stopped()) throw new Error('The analysis was stopped.');
				if (client.fen === fen && client.lines.length > 0) {
					const snapshot = engineSnapshotFromClient(fen, client);
					if (snapshot) return snapshot;
				}
			}

			startedJob = true;
			this.jobRunning = true;
			this.currentRequest = { fen, request, key };
			client.analyse(fen, toSearchSettings(request));
			await waitFor(
				() =>
					engineErrored(client) ||
					(client.fen === fen && client.lines.length > 0 && client.search !== 'searching'),
				30_000,
				'The engine did not return an analysis in time.',
				stopped
			);
			if (stopped()) throw new Error('The analysis was stopped.');
			if (engineErrored(client)) {
				throw new Error(client.error || 'The engine failed while analysing the position.');
			}
			const snapshot = engineSnapshotFromClient(fen, client);
			if (!snapshot) {
				throw new Error('The engine did not return an analysis for that position.');
			}
			return snapshot;
		} catch (error) {
			if (client.status !== 'error' && client.search === 'searching') client.pause();
			throw error;
		} finally {
			if (startedJob) {
				this.jobRunning = false;
				this.restoreLive(generation);
			}
		}
	}

	private restoreLive(generation: number): void {
		if (generation !== this.generation) return;
		const live = this.liveRequest;
		const client = this.client;
		if (!live || !client || client.status !== 'ready') return;

		this.currentRequest = live;
		client.analyse(live.fen, toSearchSettings(live.request));
	}
}
