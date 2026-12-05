import { SvelteSet } from 'svelte/reactivity';
import { downloadWasm, type DownloadProgress } from './download.js';
import {
	engineAssets,
	selectVariant,
	type Engine,
	type EngineAssets,
	type EngineVariant
} from './engines.js';
import { DEFAULT_LC0_NETWORK, type Lc0NetworkId } from './lc0.js';
import { parseUciLine, type Score, type UciInfo, type Wdl } from './uci.js';
import { createEngineWorker, type SpawnWorker, type WorkerLike } from './worker.js';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error';
export type SearchState = 'idle' | 'searching' | 'paused';

export interface SearchSettings {
	depth: number | 'infinite';
	multipv: number;
	hash?: number;
	threads?: number;
}

export interface AnalysisLine {
	multipv: number;
	depth: number;
	score: Score | null;
	pv: string[];
	nodes?: number;
	nps?: number;
	time?: number;
	seldepth?: number;
	hashfull?: number;
	tbhits?: number;
	wdl?: Wdl;
	movesleft?: number;
	eps?: number;
	cpuload?: number;
}

interface SearchRequest {
	fen: string;
	settings: SearchSettings;
}

/**
 * Owns the engine worker, its UCI handshake and the current search. A new
 * position stops the running search first and waits for `bestmove`, so late
 * lines from the old search never reach the new one.
 */
export class EngineClient {
	status = $state<EngineStatus>('idle');
	name = $state('');
	error = $state('');
	search = $state<SearchState>('idle');
	lines = $state<AnalysisLine[]>([]);
	raw = $state<string[]>([]);
	download = $state<DownloadProgress | null>(null);
	maxThreads = $state(1);
	fen = $state('');
	variant: EngineVariant;
	engine: Engine;
	network: Lc0NetworkId;

	private isolated: boolean;
	private spawn: SpawnWorker | undefined;
	private assets: EngineAssets | null = null;
	private worker: WorkerLike | null = null;
	private starting = false;
	private disposed = false;
	private wasmBlob: string | null = null;
	private engineSearching = false;
	private stopping = false;
	private queued: SearchRequest | null = null;
	private active: SearchRequest | null = null;
	private options = new SvelteSet<string>();

	constructor(
		engine: Engine,
		isolated: boolean,
		spawn?: SpawnWorker,
		network: Lc0NetworkId = DEFAULT_LC0_NETWORK
	) {
		this.engine = engine;
		this.isolated = isolated;
		this.spawn = spawn;
		this.network = network;
		this.variant = selectVariant(isolated);
	}

	start() {
		if (this.disposed || this.worker || this.starting) return;

		// Leela always runs its search on threads, which need shared memory.
		if (this.engine.kind === 'lc0' && !this.isolated) {
			this.fail('Leela Chess Zero needs cross-origin isolation to use SharedArrayBuffer.');
			return;
		}

		this.starting = true;
		this.status = 'loading';
		this.error = '';
		this.download = null;

		const assets = engineAssets(this.engine, this.isolated, this.network);
		this.assets = assets;

		// Tests inject the worker; the real engine downloads the binary first so
		// the panel can show how far along it is.
		if (this.spawn) {
			this.launch(assets.script, assets.wasm);
			return;
		}

		this.download = { loaded: 0, total: 0 };
		downloadWasm(assets.wasm, (progress) => {
			this.download = progress;
		})
			.then((blobUrl) => {
				this.wasmBlob = blobUrl;
				this.launch(assets.script, blobUrl);
			})
			.catch((error: unknown) => {
				if (this.disposed) return;

				this.starting = false;
				this.download = null;
				this.fail(error instanceof Error ? error.message : 'The engine download failed.');
			});
	}

	private launch(script: string, wasm: string) {
		if (this.disposed) {
			this.releaseWasm();
			return;
		}

		const assets = this.assets ?? { script, wasm };
		const worker = createEngineWorker({ ...assets, script, wasm }, this.spawn);
		this.worker = worker;

		// Leela takes its setup before the UCI handshake; the worker queues the
		// commands which arrive before it has loaded.
		if (assets.init) worker.postMessage({ ...assets.init, wasm });

		worker.onmessage = (event) => this.handleLine(String(event.data));
		worker.onerror = (event) => this.fail(event.message || 'The engine failed to start.');
		this.send('uci');
	}

	/**
	 * Analyses a position. The current search is stopped first; the request is
	 * remembered if the engine is not ready yet.
	 */
	analyse(fen: string, settings: SearchSettings) {
		if (this.status === 'idle' || this.status === 'error') return;

		this.fen = fen;
		this.lines = [];
		this.queued = { fen, settings };
		this.active = { fen, settings };
		this.search = 'searching';
		this.pump();
	}

	pause() {
		if (this.search === 'paused') return;

		this.queued = null;
		this.search = 'paused';

		if (this.engineSearching && !this.stopping) {
			this.send('stop');
			this.stopping = true;
		}
	}

	resume() {
		if (this.search !== 'paused' || !this.active) return;

		this.queued = this.active;
		this.search = 'searching';
		this.pump();
	}

	dispose() {
		this.disposed = true;
		this.worker?.terminate();
		this.worker = null;
		this.assets = null;
		this.starting = false;
		this.releaseWasm();
		this.engineSearching = false;
		this.stopping = false;
		this.queued = null;
		this.search = 'idle';
		this.fen = '';
		this.raw = [];
	}

	private pump() {
		if (!this.worker || this.status !== 'ready' || this.stopping) return;

		if (this.engineSearching) {
			this.send('stop');
			this.stopping = true;
			return;
		}

		const request = this.queued;
		if (!request) return;

		this.queued = null;
		// Leela has no transposition table, so it has no Hash option.
		if (this.engine.kind === 'stockfish') {
			this.send(`setoption name Hash value ${request.settings.hash ?? 64}`);
		}
		// Leela evaluates through ONNX Runtime, which sizes its own thread pool.
		if (this.engine.kind === 'stockfish' && this.variant === 'multi') {
			this.send(`setoption name Threads value ${request.settings.threads ?? 1}`);
		}
		// Ask the engine for the optional statistics it can report.
		if (this.options.has('UCI_ShowWDL')) {
			this.send('setoption name UCI_ShowWDL value true');
		}
		if (this.engine.kind === 'lc0' && this.options.has('UCI_ShowMovesLeft')) {
			this.send('setoption name UCI_ShowMovesLeft value true');
		}
		if (this.engine.kind === 'lc0' && this.options.has('UCI_ShowEPS')) {
			this.send('setoption name UCI_ShowEPS value true');
		}
		this.send(`setoption name MultiPV value ${request.settings.multipv}`);
		this.send(`position fen ${request.fen}`);
		this.send(
			request.settings.depth === 'infinite' ? 'go infinite' : `go depth ${request.settings.depth}`
		);
		this.engineSearching = true;
		this.search = 'searching';
	}

	private handleLine(line: string) {
		this.record('<', line);
		const event = parseUciLine(line);

		switch (event.type) {
			case 'id':
				this.name = event.name;
				break;
			case 'uciok':
				this.send('isready');
				break;
			case 'readyok':
				this.status = 'ready';
				this.download = null;
				this.releaseWasm();
				this.pump();
				break;
			case 'info':
				if (this.engineSearching && !this.stopping && this.search === 'searching') {
					this.merge(event.info);
				}
				break;
			case 'option':
				this.options.add(event.option.name);
				if (event.option.name === 'Threads' && event.option.max !== undefined) {
					this.maxThreads = Math.min(event.option.max, 32);
				}
				break;
			case 'bestmove':
				this.finished();
				break;
			default:
				break;
		}
	}

	private merge(info: UciInfo) {
		if (info.pv.length === 0) return;
		if (info.multipv > (this.active?.settings.multipv ?? 1)) return;

		const existing = this.lines.find((line) => line.multipv === info.multipv);
		if (existing && existing.depth > info.depth) return;

		const line: AnalysisLine = {
			multipv: info.multipv,
			depth: info.depth,
			score: info.score ?? existing?.score ?? null,
			pv: info.pv,
			nodes: info.nodes,
			nps: info.nps,
			time: info.time,
			seldepth: info.seldepth,
			hashfull: info.hashfull,
			tbhits: info.tbhits,
			wdl: info.wdl,
			movesleft: info.movesleft,
			eps: info.eps,
			cpuload: info.cpuload
		};

		this.lines = [...this.lines.filter((entry) => entry.multipv !== info.multipv), line].sort(
			(a, b) => a.multipv - b.multipv
		);
	}

	private finished() {
		this.engineSearching = false;
		this.stopping = false;

		if (this.queued) {
			this.pump();
			return;
		}

		if (this.search === 'searching') this.search = 'idle';
	}

	private send(command: string) {
		this.worker?.postMessage(command);
		this.record('>', command);
	}

	private record(direction: '<' | '>', line: string) {
		this.raw = [...this.raw, `${direction} ${line}`].slice(-300);
	}

	private releaseWasm() {
		if (this.wasmBlob) {
			URL.revokeObjectURL(this.wasmBlob);
			this.wasmBlob = null;
		}
	}

	private fail(message: string) {
		this.error = message;
		this.status = 'error';
		this.starting = false;
		this.download = null;
		this.releaseWasm();
	}
}
