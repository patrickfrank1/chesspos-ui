import type { WorkerLike } from '../../lib/engine/worker.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const AFTER_E4_FEN = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

export class FakeWorker implements WorkerLike {
	onmessage: ((event: MessageEvent<string>) => void) | null = null;
	onerror: ((event: ErrorEvent) => void) | null = null;
	sent: string[] = [];
	messages: object[] = [];

	postMessage(message: string | object) {
		if (typeof message === 'string') this.sent.push(message);
		else this.messages.push(message);
	}

	terminate() {
		this.sent.push('terminate');
	}

	send(line: string) {
		this.onmessage?.({ data: line } as MessageEvent<string>);
	}

	fail(message: string) {
		this.onerror?.({ message } as ErrorEvent);
	}
}

export interface FakeInfo {
	depth: number;
	pv: string[];
	multipv?: number;
	score?: number;
	nodes?: number;
	time?: number;
}

export function infoLine({ depth, pv, multipv = 1, score, nodes, time }: FakeInfo): string {
	const parts = [`info depth ${depth}`, `seldepth ${depth + 2}`, `multipv ${multipv}`];

	if (score !== undefined) parts.push(`score cp ${score}`);
	if (nodes !== undefined) parts.push(`nodes ${nodes}`);
	if (time !== undefined) parts.push(`time ${time}`);

	parts.push(`pv ${pv.join(' ')}`);

	return parts.join(' ');
}
