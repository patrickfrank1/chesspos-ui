import { selectVariant, type Engine, type EngineVariant } from './engines.js';
import { parseUciLine, type Score, type UciInfo } from './uci.js';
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
	fen = $state('');
	variant: EngineVariant;
	engine: Engine;

	private isolated: boolean;
	private spawn: SpawnWorker | undefined;
	private worker: WorkerLike | null = null;
	private engineSearching = false;
	private stopping = false;
	private queued: SearchRequest | null = null;
	private active: SearchRequest | null = null;

	constructor(engine: Engine, isolated: boolean, spawn?: SpawnWorker) {
		this.engine = engine;
		this.isolated = isolated;
		this.spawn = spawn;
		this.variant = selectVariant(isolated);
	}

	start() {
		if (this.worker) return;

		this.status = 'loading';
		this.error = '';

		const worker = createEngineWorker(this.engine, this.isolated, this.spawn);
		this.worker = worker;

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
		this.worker?.terminate();
		this.worker = null;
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
		this.send(`setoption name Hash value ${request.settings.hash ?? 64}`);
		if (this.variant === 'multi') {
			this.send(`setoption name Threads value ${request.settings.threads ?? 1}`);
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
				this.pump();
				break;
			case 'info':
				if (this.engineSearching && !this.stopping && this.search === 'searching') {
					this.merge(event.info);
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
			hashfull: info.hashfull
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

	private fail(message: string) {
		this.error = message;
		this.status = 'error';
	}
}
