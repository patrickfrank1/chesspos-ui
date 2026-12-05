import { selectVariant, type Engine, type EngineVariant } from './engines.js';
import { createEngineWorker, type SpawnWorker, type WorkerLike } from './worker.js';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Owns the engine worker and its UCI handshake. Searches are added on top of
 * this in the analysis slice.
 */
export class EngineClient {
	status = $state<EngineStatus>('idle');
	name = $state('');
	error = $state('');
	variant: EngineVariant;
	engine: Engine;

	private isolated: boolean;
	private spawn: SpawnWorker | undefined;
	private worker: WorkerLike | null = null;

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
		worker.postMessage('uci');
	}

	dispose() {
		this.worker?.terminate();
		this.worker = null;
	}

	private handleLine(line: string) {
		if (line === 'uciok') {
			this.worker?.postMessage('isready');
			return;
		}

		if (line === 'readyok') {
			this.status = 'ready';
			return;
		}

		if (line.startsWith('id name ')) {
			this.name = line.slice('id name '.length);
		}
	}

	private fail(message: string) {
		this.error = message;
		this.status = 'error';
	}
}
